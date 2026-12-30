require "rails_helper"

RSpec.describe "Backmarket モニタリングの収集設定", type: :request do
  let(:path) { "/api/v1/backmarket_monitoring/watch_targets" }
  let(:seller_url) { "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc" }

  it "出品者ページとモデルの収集設定を登録・一覧・更新・削除すること" do
    post path, params: { name: "Likewize", seller_url:, models: ["Mac Studio"], enabled: true }, as: :json
    assert_schema_conform(200)
    expect(response.parsed_body).to include("seller_url" => seller_url, "models" => ["mac studio"],
                                            "merchant_id" => nil, "crawl_interval_minutes" => 60,
                                            "crawl_enqueued_at" => nil)
    id = response.parsed_body.fetch("id")
    later = create(:backmarket_monitoring_watch_target)

    get path
    assert_schema_conform(200)
    expect(response.parsed_body.fetch("watch_targets").pluck("id")).to eq([later.id, id])

    params = { name: "Likewize Mac", seller_url:, models: ["Mac Studio", "Mac mini"], enabled: false,
               crawl_interval_minutes: 60 }
    put "#{path}/#{id}", params:, as: :json
    assert_schema_conform(200)
    expect(response.parsed_body).to include("name" => "Likewize Mac", "models" => ["mac studio", "mac mini"],
                                            "enabled" => false, "crawl_interval_minutes" => 60)

    create(:backmarket_monitoring_watch_result, watch_target_id: id)
    delete "#{path}/#{id}"
    assert_schema_conform(200)
    expect(BackmarketMonitoring::WatchTarget.pluck(:id)).to eq([later.id])
  end

  it "名前か出品者ページの URL が255文字を超える登録と更新は 400 を返すこと" do
    long_url = seller_url.sub("likewize-japan-k-k", "s" * 200)
    [{ name: "a" * 256, seller_url: }, { name: "x", seller_url: long_url }].each do |params|
      post path, params: params.merge(models: ["mac"]), as: :json
      assert_response_schema_confirm(400)
    end

    watch_target = create(:backmarket_monitoring_watch_target)
    [{ name: "a" * 256 }, { seller_url: long_url }].each do |params|
      put "#{path}/#{watch_target.id}", params:, as: :json
      assert_response_schema_confirm(400)
    end
  end

  it "不正な入力の登録と更新は、理由の文を付けて 400 を返すこと" do
    watch_target = create(:backmarket_monitoring_watch_target)
    invalid = { name: "", seller_url:, models: ["mac"] }

    post path, params: invalid, as: :json
    assert_response_schema_confirm(400)
    expect(response.parsed_body.dig("error", "message")).to eq("名前は1〜255文字で入力してください")

    put "#{path}/#{watch_target.id}", params: invalid, as: :json
    assert_response_schema_confirm(400)
    expect(response.parsed_body.dig("error", "message")).to eq("名前は1〜255文字で入力してください")
  end

  it "更新で省略した項目は変えないこと" do
    watch_target = create(:backmarket_monitoring_watch_target, enabled: false, crawl_interval_minutes: 120)

    put "#{path}/#{watch_target.id}", params: { name: "renamed" }, as: :json

    assert_schema_conform(200)
    expect(watch_target.reload).to have_attributes(name: "renamed", merchant_id: 14, models: ["mac studio", "mac mini"],
                                                   enabled: false, crawl_interval_minutes: 120)
  end

  it "出品者ページ以外の URL・モデルの無い登録・選択肢に無い取得間隔は 400、無い収集設定は 404 を返すこと" do
    post path, params: { name: "x", seller_url: "https://www.backmarket.co.jp/ja-jp/p/mac/1", models: ["mac"] },
               as: :json
    assert_response_schema_confirm(400)
    post path, params: { name: "x", seller_url:, models: [] }, as: :json
    assert_response_schema_confirm(400)
    post path, params: { name: "x", seller_url:, models: ["mac"], crawl_interval_minutes: 15 }, as: :json
    assert_response_schema_confirm(400)
    delete "#{path}/0"
    assert_schema_conform(404)
  end

  it "空白だけの id の更新と削除は 404 を返すこと" do
    put "#{path}/%20", params: { name: "x" }, as: :json
    assert_response_schema_confirm(404)
    delete "#{path}/%20"
    assert_response_schema_confirm(404)
  end
end
