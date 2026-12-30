require "rails_helper"

RSpec.describe "商品クロール設定", type: :request do
  let(:params) do
    {
      name: "phone", enabled: true, crawl_interval_minutes: 40, min_price: 100,
      search_urls: ["https://jp.mercari.com/search?search_keyword=phone", "https://iosys.co.jp/items?q=phone"],
      required_keywords: ["phone"], negative_keywords: []
    }
  end

  it "検索 URL とフィルターをまとめて作成・取得・更新・削除すること" do
    expect { post "/api/v1/product_monitoring/crawl_settings", params:, as: :json }.to change(ProductMonitoring::CrawlSetting, :count).by(1)
    assert_schema_conform(200)
    id = response.parsed_body.fetch("id")
    expect(ProductMonitoring::CrawlSetting.find(id)).to have_attributes(search_urls: params[:search_urls],
                                                                        crawl_interval_minutes: 40)

    get "/api/v1/product_monitoring/crawl_settings"
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("crawl_settings").pluck("id")).to eq([id])

    put "/api/v1/product_monitoring/crawl_settings/#{id}",
        params: params.merge(required_keywords: ["updated"], crawl_interval_minutes: 1440), as: :json
    assert_schema_conform(200)
    expect(response.parsed_body).to include("required_keywords" => ["updated"], "crawl_interval_minutes" => 1440)

    get "/api/v1/product_monitoring/crawl_settings/#{id}"
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("id")).to eq(id)

    delete "/api/v1/product_monitoring/crawl_settings/#{id}"
    assert_schema_conform(200)
    expect(ProductMonitoring::CrawlSetting.exists?(id)).to be(false)

    get "/api/v1/product_monitoring/crawl_settings/#{id}"
    assert_schema_conform(404)
  end

  context "保存済みの結果がある設定を更新するとき" do
    let(:crawl_setting) do
      create(:product_monitoring_crawl_setting, params.slice(:name, :enabled, :min_price, :search_urls, :required_keywords))
    end
    let!(:kept) { create(:product_monitoring_crawl_result, crawl_setting:, name: "phone pro", price: 500) }
    let!(:unmatched) { create(:product_monitoring_crawl_result, crawl_setting:, name: "phone case", price: 200) }

    {
      required_keywords: [%w[phone pro], :kept],
      negative_keywords: [["case"], :kept],
      min_price: [300, :kept],
      max_price: [300, :unmatched]
    }.each do |key, (value, remaining)|
      it "#{key} を変えると新しい条件に一致しない結果を削除すること" do
        put "/api/v1/product_monitoring/crawl_settings/#{crawl_setting.id}", params: params.merge(key => value), as: :json
        assert_schema_conform(200)
        expect(crawl_setting.crawl_results.pluck(:id)).to eq([public_send(remaining).id])
      end
    end

    it "条件以外だけを変えると結果を削除しないこと" do
      allow(ProductMonitoring::Crawling::CrawlResultCleaner).to receive(:call)
      put "/api/v1/product_monitoring/crawl_settings/#{crawl_setting.id}",
          params: params.merge(name: "changed", enabled: false), as: :json
      assert_schema_conform(200)
      expect(ProductMonitoring::Crawling::CrawlResultCleaner).not_to have_received(:call)
      expect(crawl_setting.crawl_results.pluck(:id)).to contain_exactly(kept.id, unmatched.id)
    end
  end

  it "未対応の URL を拒否し保存済みの設定を変更しないこと" do
    crawl_setting = create(:product_monitoring_crawl_setting, name: "phone")
    put "/api/v1/product_monitoring/crawl_settings/#{crawl_setting.id}",
        params: params.merge(name: "changed", search_urls: ["https://evil.example/search?q=x"]), as: :json
    assert_schema_conform(400)
    expect(response.parsed_body.dig("error", "message")).to eq("検索結果URLのサイトには対応していません")
    expect(crawl_setting.reload.name).to eq("phone")
  end

  it "https:// で始まらない検索結果URLの登録と更新は、理由の文を付けて 400 を返し、保存しないこと" do
    crawl_setting = create(:product_monitoring_crawl_setting, name: "phone")
    ["mailto:x", "mailto:", "gid:x"].each do |url|
      invalid = params.merge(name: "changed", search_urls: [url])
      expect { post "/api/v1/product_monitoring/crawl_settings", params: invalid, as: :json }
        .not_to change(ProductMonitoring::CrawlSetting, :count)
      assert_schema_conform(400)
      expect(response.parsed_body.dig("error", "message")).to start_with("検索結果URLは https:// で始め")

      put "/api/v1/product_monitoring/crawl_settings/#{crawl_setting.id}", params: invalid, as: :json
      assert_schema_conform(400)
      expect(response.parsed_body.dig("error", "message")).to start_with("検索結果URLは https:// で始め")
    end
    expect(crawl_setting.reload.name).to eq("phone")
  end

  {
    "語句は各255文字以内、50件まで指定できます" => [
      { required_keywords: "phone" }, { required_keywords: { a: "phone" } }, { required_keywords: 1 },
      { required_keywords: nil }, { required_keywords: ["phone", { a: 1 }] }, { negative_keywords: "case" }
    ],
    "価格は0以上の整数で入力してください" => [{ min_price: [100] }, { max_price: { a: 100 } }]
  }.each do |message, conditions|
    conditions.each do |condition|
      it "条件の型が不正な #{condition} の登録と更新は 400 を返し、保存しないこと" do
        crawl_setting = create(:product_monitoring_crawl_setting, **params, max_price: 900)
        invalid = params.merge(name: "changed", **condition)

        expect { post "/api/v1/product_monitoring/crawl_settings", params: invalid, as: :json }
          .not_to change(ProductMonitoring::CrawlSetting, :count)
        assert_response_schema_confirm(400)
        expect(response.parsed_body.dig("error", "message")).to eq(message)

        expect { put "/api/v1/product_monitoring/crawl_settings/#{crawl_setting.id}", params: invalid, as: :json }
          .not_to(change { crawl_setting.reload.attributes })
        assert_response_schema_confirm(400)
        expect(response.parsed_body.dig("error", "message")).to eq(message)
      end
    end
  end

  it "設定の登録時に iosys のグループ検索を拒否すること" do
    expect do
      post "/api/v1/product_monitoring/crawl_settings",
           params: params.merge(search_urls: ["https://iosys.co.jp/items?t=g&q=ipad"]), as: :json
    end.not_to change(ProductMonitoring::CrawlSetting, :count)
    assert_schema_conform(400)
    expect(response.parsed_body.to_s).to include("個別出品", "t=gなし")
  end

  it "無効な設定でも手動同期を投入すること" do
    sync_job = ProductMonitoring::Crawling::Iosys::ListPage::SyncJob
    allow(sync_job).to receive(:perform_async)
    crawl_setting = create(:product_monitoring_crawl_setting, enabled: false, search_urls: ["https://iosys.co.jp/items?q=x"])
    post "/api/v1/product_monitoring/crawl_settings/#{crawl_setting.id}/sync"
    assert_schema_conform(202)
    expect(sync_job).to have_received(:perform_async).with(crawl_setting.id, true)
    expect(crawl_setting.crawl_statuses.pluck(:platform)).to eq(["iosys"])
  end

  it "サイトごとの取得の状況を、失敗中と止まっているかを添えて返すこと" do
    crawl_setting = create(:product_monitoring_crawl_setting, search_urls: ["https://iosys.co.jp/items?q=x"],
                                                              crawl_interval_minutes: 10, updated_at: 1.day.ago)
    create(:product_monitoring_crawl_status, crawl_setting:, platform: "mercari", created_at: 1.day.ago,
                                             last_succeeded_at: 2.hours.ago, last_failed_at: 1.minute.ago)
    create(:product_monitoring_crawl_status, crawl_setting:, platform: "iosys", last_succeeded_at: 1.minute.ago)

    get "/api/v1/product_monitoring/crawl_settings"
    assert_schema_conform(200)
    statuses = response.parsed_body.dig("crawl_settings", 0, "crawl_statuses")
    expect(statuses.pluck("platform", "failing", "stalled")).to eq([["iosys", false, false], ["mercari", true, true]])
    expect(statuses.last.keys).to contain_exactly("platform", "last_succeeded_at", "last_failed_at", "failing", "stalled")

    get "/api/v1/product_monitoring/crawl_settings/#{crawl_setting.id}"
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("crawl_statuses").size).to eq(2)
  end
end

RSpec.describe "検索ワードによる収集設定", type: :request do
  it "検索ワードとサイトを保存して取得・更新すること" do
    post "/api/v1/product_monitoring/crawl_settings", params: { name: "検索", search_keyword: " phone ", platforms: ["yahoo_auction"] }, as: :json
    assert_schema_conform(200)
    id = response.parsed_body.fetch("id")
    expect(response.parsed_body.slice("search_keyword", "platforms", "search_urls")).to eq(
      "search_keyword" => "phone", "platforms" => ["yahoo_auction"], "search_urls" => []
    )
    put "/api/v1/product_monitoring/crawl_settings/#{id}", params: { name: "検索", search_keyword: "tablet", platforms: ["iosys"] }, as: :json
    assert_schema_conform(200)
    expect(ProductMonitoring::CrawlSetting.find(id).attributes.slice("search_keyword", "platforms")).to eq("search_keyword" => "tablet", "platforms" => ["iosys"])
  end

  it "片方だけの入力や未対応サイトを URL があっても拒否すること" do
    base = { name: "検索", search_urls: ["https://iosys.co.jp/items?q=x"] }
    [{ search_keyword: "phone" }, { platforms: ["iosys"] }, { search_keyword: "phone", platforms: ["unknown"] }].each do |values|
      post "/api/v1/product_monitoring/crawl_settings", params: base.merge(values), as: :json
      assert_schema_conform(400)
    end
  end

  it "Yahoo!フリマに使えない検索ワードを理由とともに拒否すること" do
    ["iPad/Pro", "iPad\nPro"].each do |search_keyword|
      post "/api/v1/product_monitoring/crawl_settings",
           params: { name: "検索", search_keyword: search_keyword, platforms: %w[iosys yahoo_fleamarket] }, as: :json
      assert_schema_conform(400)
      expect(response.parsed_body.to_s).to include("Yahoo!フリマの検索ワードには / と制御文字を使用できません")
    end
  end

  it "他のサイトではスラッシュを含む検索ワードを保存すること" do
    post "/api/v1/product_monitoring/crawl_settings",
         params: { name: "検索", search_keyword: "iPad/Pro", platforms: ["iosys"] }, as: :json
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("search_keyword")).to eq("iPad/Pro")
  end
end
