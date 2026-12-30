require "rails_helper"

RSpec.describe "モニター", type: :request do
  let(:settings) do
    { name: "phone", enabled: true, required_keywords: ["phone"],
      negative_keywords: ["case"], min_price: nil, max_price: 1_000 }
  end

  it "設定を登録・取得・更新・削除する" do
    post "/api/v1/product_monitoring/monitors", params: settings, as: :json
    assert_schema_conform(200)
    id = response.parsed_body.fetch("id")
    get "/api/v1/product_monitoring/monitors"
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("monitors").pluck("id")).to include(id)
    expect(response.parsed_body).to have_key("discord_configured")
    put "/api/v1/product_monitoring/monitors/#{id}", params: settings.merge(min_price: 2_000), as: :json
    assert_schema_conform(400)
    put "/api/v1/product_monitoring/monitors/#{id}", params: settings.merge(name: "updated"), as: :json
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("name")).to eq("updated")
    delete "/api/v1/product_monitoring/monitors/#{id}"
    assert_schema_conform(200)
    expect(ProductMonitoring::Monitor.exists?(id)).to be(false)
    put "/api/v1/product_monitoring/monitors/#{id}", params: settings, as: :json
    assert_schema_conform(404)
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
        monitor = create(:product_monitoring_monitor, **settings, min_price: 100)
        invalid = settings.merge(name: "changed", **condition)

        expect { post "/api/v1/product_monitoring/monitors", params: invalid, as: :json }
          .not_to change(ProductMonitoring::Monitor, :count)
        assert_response_schema_confirm(400)
        expect(response.parsed_body.dig("error", "message")).to eq(message)

        expect { put "/api/v1/product_monitoring/monitors/#{monitor.id}", params: invalid, as: :json }
          .not_to(change { monitor.reload.attributes })
        assert_response_schema_confirm(400)
        expect(response.parsed_body.dig("error", "message")).to eq(message)
      end
    end
  end

  it "空白だけの id は、どの API でも 404 を返すこと" do
    path = "/api/v1/product_monitoring/monitors/%20"
    [
      -> { put path, params: settings, as: :json }, -> { delete path }, -> { get "#{path}/crawl_results" },
      -> { get "#{path}/summary" }, -> { get "#{path}/transactions" },
      -> { post "#{path}/aggregate_daily_market_prices" }
    ].each do |request|
      request.call
      assert_response_schema_confirm(404)
    end
  end

  it "全計測から条件に一致する商品を売り切れも含めて新着順に重複なく返す" do
    setting = ProductMonitoring::Monitor.create!(settings)
    create(:product_monitoring_crawl_result, name: "phone", price: 500, sold: false, platform: "iosys",
                                             external_id: "one")
    create(:product_monitoring_crawl_result, name: "phone", price: 500, sold: false, platform: "iosys",
                                             external_id: "one")
    create(:product_monitoring_crawl_result, name: "phone", price: 500, sold: false, platform: "mercari",
                                             external_id: "two")
    create(:product_monitoring_crawl_result, name: "phone case", price: 1, sold: false)
    create(:product_monitoring_crawl_result, name: "phone", price: 1, sold: true, sold_at: Time.current,
                                             external_id: "sold")
    create(:product_monitoring_crawl_result, :excluded, name: "phone", price: 1, sold: false)
    get "/api/v1/product_monitoring/monitors/#{setting.id}/crawl_results"
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("crawl_results").pluck("external_id")).to eq(%w[sold two one])
  end

  it "条件の変更時だけ古い相場を消し、設定削除時にも相場を削除する" do
    setting = ProductMonitoring::Monitor.create!(settings)
    setting.daily_market_prices.create!(date: Date.current, transaction_count: 1)
    put "/api/v1/product_monitoring/monitors/#{setting.id}", params: settings.merge(name: "updated"), as: :json
    expect(setting.daily_market_prices.count).to eq(1)
    put "/api/v1/product_monitoring/monitors/#{setting.id}", params: settings.merge(max_price: 500), as: :json
    expect(setting.daily_market_prices.count).to eq(0)
    setting.daily_market_prices.create!(date: Date.current, transaction_count: 1)
    delete "/api/v1/product_monitoring/monitors/#{setting.id}"
    expect(ProductMonitoring::DailyMarketPrice.count).to eq(0)
  end

  it "新着通知の指定を保存し、条件か新着通知の指定を変えたときだけ新着通知の基準を取り直す" do
    post "/api/v1/product_monitoring/monitors", params: settings.merge(newest_notification_enabled: true), as: :json
    assert_schema_conform(200)
    expect(response.parsed_body).to include("newest_notification_enabled" => true)
    expect(response.parsed_body).not_to have_key("newest_notified_until")
    setting = ProductMonitoring::Monitor.find(response.parsed_body.fetch("id"))
    url = "/api/v1/product_monitoring/monitors/#{setting.id}"
    base = settings.merge(newest_notification_enabled: true)

    setting.update!(newest_notified_until: Time.current)
    put url, params: base.merge(name: "updated"), as: :json
    expect(setting.reload.newest_notified_until).not_to be_nil
    put url, params: base.merge(max_price: 500), as: :json
    expect(setting.reload.newest_notified_until).to be_nil

    setting.update!(newest_notified_until: Time.current)
    put url, params: base.merge(max_price: 500, newest_notification_enabled: false), as: :json
    expect(setting.reload).to have_attributes(newest_notification_enabled: false, newest_notified_until: nil)
  end

  it "条件に一致する商品を重複を除いて新着順に最大8件返す" do
    setting = ProductMonitoring::Monitor.create!(settings)
    create(:product_monitoring_crawl_result, name: "phone", price: 10, sold: false, external_id: "item-0")
    expected = (1..8).map do |price|
      create(:product_monitoring_crawl_result, name: "phone", price: price * 10, sold: price.even?,
                                               sold_at: (Time.current if price.even?), external_id: "item-#{price}")
    end
    create(:product_monitoring_crawl_result, name: "phone case", price: 1, sold: false)

    get "/api/v1/product_monitoring/monitors/#{setting.id}/crawl_results"

    assert_schema_conform(200)
    expect(response.parsed_body).to include("page" => nil, "per_page" => nil, "has_more" => nil)
    expect(response.parsed_body.fetch("crawl_results").pluck("id")).to eq(expected.reverse.map(&:id))
  end

  it "詳細は出品をページ間でも重複させずに24件ずつ返すこと" do
    setting = ProductMonitoring::Monitor.create!(settings)
    undated = create(:product_monitoring_crawl_result, name: "phone", price: 10, sold: true, external_id: "undated")
    items = Array.new(35) do |index|
      create(:product_monitoring_crawl_result, name: "phone", price: 100 + index, sold: false,
                                               external_id: "item-#{index}",
                                               recency_at: Time.zone.parse("2026-11-01 09:00:00") + index.hours)
    end
    first_listing = items.last
    create(:product_monitoring_crawl_result, name: "phone", price: 100, sold: false,
                                             platform: first_listing.platform, external_id: first_listing.external_id,
                                             recency_at: items.first.recency_at + 1.minute)
    path = "/api/v1/product_monitoring/monitors/#{setting.id}/crawl_results"

    get path, params: { sale_status: "all", sort: "newest", page: 1 }
    assert_schema_conform(200)
    expect(response.parsed_body).to include("page" => 1, "per_page" => 24, "has_more" => true)
    expect(response.parsed_body.fetch("crawl_results").pluck("id")).to eq(items.last(24).reverse.map(&:id))

    get path, params: { sale_status: "all", sort: "newest", page: 2 }
    assert_schema_conform(200)
    expect(response.parsed_body).to include("page" => 2, "per_page" => 24, "has_more" => false)
    expected = items.first(11).reverse.map(&:id) + [undated.id]
    expect(response.parsed_body.fetch("crawl_results").pluck("id")).to eq(expected)

    get path, params: { page: 3 }
    assert_schema_conform(200)
    expect(response.parsed_body).to include("page" => 3, "crawl_results" => [], "has_more" => false)
  end

  it "販売状態と並びを変えると、その条件の先頭ページを返す" do
    setting = ProductMonitoring::Monitor.create!(settings)
    undated = create(:product_monitoring_crawl_result, name: "phone", price: 900, sold: true, external_id: "undated")
    cheap_on_sale = create(:product_monitoring_crawl_result, name: "phone", price: 100, sold: false,
                                                             external_id: "cheap",
                                                             recency_at: Time.zone.parse("2026-11-01 09:00:00"))
    pricey_sold = create(:product_monitoring_crawl_result, name: "phone", price: 800, sold: true,
                                                           external_id: "pricey",
                                                           sold_at: Time.zone.parse("2026-06-01 09:00:00"),
                                                           recency_at: Time.zone.parse("2026-06-01 09:00:00"))
    path = "/api/v1/product_monitoring/monitors/#{setting.id}/crawl_results"

    get path, params: { sale_status: "sold", sort: "price_desc", page: 1 }
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("crawl_results").pluck("id")).to eq([undated.id, pricey_sold.id])

    get path, params: { sale_status: "on_sale", sort: "price_asc", page: 1 }
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("crawl_results").pluck("id")).to eq([cheap_on_sale.id])
    expect(response.parsed_body.fetch("has_more")).to be(false)
  end

  it "詳細の販売状態、並び、page が不正なら 400 を返す" do
    setting = ProductMonitoring::Monitor.create!(settings)
    path = "/api/v1/product_monitoring/monitors/#{setting.id}/crawl_results"

    get path, params: { sale_status: "other", sort: "newest", page: 1 }
    assert_response_schema_confirm(400)
    get path, params: { sale_status: "all", sort: "name", page: 1 }
    assert_response_schema_confirm(400)
    [0, -1, "", "1.5", "0x2", "1_2", ["2"], { value: "2" }].each do |page|
      get path, params: { page: }
      assert_response_schema_confirm(400)
    end
  end

  describe "最安値と直近30日の平均取引価格" do
    it "収集結果の8件の外も含めた販売中の最安値と、取引件数で重み付けした平均を返すこと" do
      setting = ProductMonitoring::Monitor.create!(settings)
      create(:product_monitoring_crawl_result, name: "phone", price: 300, sold: false)
      9.times { create(:product_monitoring_crawl_result, name: "phone", price: 900, sold: false) }
      create(:product_monitoring_crawl_result, name: "phone", price: 100, sold: true)
      create(:product_monitoring_crawl_result, :excluded, name: "phone", price: 100, sold: false)
      create(:product_monitoring_crawl_result, name: "phone case", price: 100, sold: false)
      setting.daily_market_prices.create!(date: Date.current - 2, average_transaction_price: 700,
                                          transaction_count: 1)
      setting.daily_market_prices.create!(date: Date.current - 1, average_transaction_price: 800,
                                          transaction_count: 3)
      setting.daily_market_prices.create!(date: Date.current, transaction_count: 0)

      get "/api/v1/product_monitoring/monitors/#{setting.id}/summary"

      assert_schema_conform(200)
      expect(response.parsed_body).to eq("lowest_price" => 300, "recent_average_transaction_price" => 775)
    end

    it "販売状態が不明の収集結果があっても、最安値と詳細の販売中の先頭の価格が一致し、不明なものはすべてに残ること" do
      setting = ProductMonitoring::Monitor.create!(settings)
      unknown = create(:product_monitoring_crawl_result, name: "phone", price: 100, sold: nil)
      on_sale = create(:product_monitoring_crawl_result, name: "phone", price: 200, sold: false)
      path = "/api/v1/product_monitoring/monitors/#{setting.id}"

      get "#{path}/summary"
      assert_schema_conform(200)
      expect(response.parsed_body.fetch("lowest_price")).to eq(200)

      get "#{path}/crawl_results", params: { sale_status: "on_sale", sort: "price_asc", page: 1 }
      assert_schema_conform(200)
      expect(response.parsed_body.fetch("crawl_results").pluck("id")).to eq([on_sale.id])

      get "#{path}/crawl_results", params: { sale_status: "all", sort: "price_asc", page: 1 }
      assert_schema_conform(200)
      expect(response.parsed_body.fetch("crawl_results").pluck("id")).to eq([unknown.id, on_sale.id])
    end

    it "該当がなければ null を返すこと" do
      setting = ProductMonitoring::Monitor.create!(settings)
      create(:product_monitoring_crawl_result, name: "phone", price: 100, sold: true)
      setting.daily_market_prices.create!(date: Date.current, transaction_count: 0)

      get "/api/v1/product_monitoring/monitors/#{setting.id}/summary"

      assert_schema_conform(200)
      expect(response.parsed_body).to eq("lowest_price" => nil, "recent_average_transaction_price" => nil)
    end

    it "存在しないモニターは 404 を返すこと" do
      get "/api/v1/product_monitoring/monitors/0/summary"
      assert_schema_conform(404)
    end
  end

  describe "日次相場の集計" do
    it "直近365日を集計し日ごとの結果を返すこと" do
      monitor = create(:product_monitoring_monitor, required_keywords: ["phone"])
      create(:product_monitoring_crawl_result, name: "phone", price: 500, sold: true, sold_at: Time.zone.now)

      post "/api/v1/product_monitoring/monitors/#{monitor.id}/aggregate_daily_market_prices"
      assert_schema_conform(200)

      get "/api/v1/product_monitoring/daily_market_prices"
      assert_schema_conform(200)
      results = response.parsed_body.fetch("daily_market_prices")
      expect(results.size).to eq(365)
      expect(results.last).to include("date" => Time.zone.today.to_s, "average_transaction_price" => 500,
                                      "median_transaction_price" => 500, "lowest_transaction_price" => 500,
                                      "highest_transaction_price" => 500, "transaction_count" => 1)
    end

    it "期間内の集計対象になる取引を売れた日の新しい順に返すこと" do
      monitor = create(:product_monitoring_monitor, required_keywords: ["phone"])
      date = Date.new(2026, 11, 1)
      create(:product_monitoring_crawl_result, external_id: "old", name: "phone", sold: true,
                                               sold_at: date.in_time_zone.change(hour: 12))
      create(:product_monitoring_crawl_result, external_id: "new", name: "phone", sold: true,
                                               sold_at: (date + 1).in_time_zone)
      create(:product_monitoring_crawl_result, external_id: "other", name: "tablet", sold: true,
                                               sold_at: date.in_time_zone)
      create(:product_monitoring_crawl_result, external_id: "outside", name: "phone", sold: true,
                                               sold_at: (date - 1).in_time_zone)

      get "/api/v1/product_monitoring/monitors/#{monitor.id}/transactions",
          params: { start_date: date.to_s, end_date: (date + 1).to_s }
      assert_schema_conform(200)
      expect(response.parsed_body.fetch("transactions").pluck("external_id")).to eq(%w[new old])
    end

    it "同じサイトの同じ出品は1件にまとめサイトが違う同じ出品IDの取引は別々に返すこと" do
      monitor = create(:product_monitoring_monitor, required_keywords: ["phone"])
      sold_at = Date.new(2026, 11, 1).in_time_zone.change(hour: 12)
      create(:product_monitoring_crawl_result, platform: "mercari", external_id: "x1", name: "phone", sold: true,
                                               sold_at:)
      create(:product_monitoring_crawl_result, platform: "mercari", external_id: "x1", name: "phone", sold: true,
                                               sold_at:)
      create(:product_monitoring_crawl_result, platform: "yahoo_auction", external_id: "x1", name: "phone",
                                               sold: true, sold_at:)

      get "/api/v1/product_monitoring/monitors/#{monitor.id}/transactions",
          params: { start_date: sold_at.to_date.to_s, end_date: sold_at.to_date.to_s }
      assert_schema_conform(200)
      expect(response.parsed_body.fetch("transactions").pluck("platform")).to contain_exactly("mercari",
                                                                                              "yahoo_auction")
    end

    it "期間の日付が無いか不正なとき、直し方の文言を付けて 400 を返すこと" do
      url = "/api/v1/product_monitoring/monitors/#{create(:product_monitoring_monitor).id}/transactions"
      valid = { start_date: "2026-11-01", end_date: "2026-11-01" }
      invalid_values = [nil, "", "invalid", "mon", "2026-02-30", "20261101", "2026-W44-7", "2026-11-01" * 20,
                        ["2026-11-01"]]

      { start_date: "開始日", end_date: "終了日" }.each do |key, label|
        invalid_values.each do |value|
          get url, params: value.nil? ? valid.except(key) : valid.merge(key => value)
          assert_response_schema_confirm(400)
          expect(response.parsed_body.dig("error", "message")).to eq("#{label}は YYYY-MM-DD の形式で指定してください")
        end
      end
    end

    it "取引の期間は365日以内で開始日以前に終了しないこと" do
      setting = create(:product_monitoring_monitor)
      url = "/api/v1/product_monitoring/monitors/#{setting.id}/transactions"
      get url, params: { start_date: "2026-01-01", end_date: "2026-12-31" }
      assert_schema_conform(200)
      get url, params: { start_date: "2026-01-01", end_date: "2027-01-01" }
      assert_schema_conform(400)
      get url, params: { start_date: "2026-01-02", end_date: "2026-01-01" }
      assert_schema_conform(400)
    end
  end
end
