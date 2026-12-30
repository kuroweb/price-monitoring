require "rails_helper"

RSpec.describe "除外した出品", type: :request do
  let(:path) { "/api/v1/product_monitoring/excluded_listings" }

  it "サイトと出品IDを登録し、最新の収集結果の名前・商品ページ・画像を付けて一覧し、解除すること" do
    create(:product_monitoring_crawl_result, platform: "mercari", external_id: "m1", name: "old")
    create(:product_monitoring_crawl_result, platform: "mercari", external_id: "m1", name: "new",
                                             product_url: "https://jp.mercari.com/item/m1", thumbnail_url: "https://example.com/m1.jpg")
    create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "m1", name: "other site")

    post path, params: { platform: "mercari", external_id: " m1 " }, as: :json
    assert_schema_conform(200)
    expect(response.parsed_body).to include("platform" => "mercari", "external_id" => "m1")
    id = response.parsed_body.fetch("id")
    gone = create(:product_monitoring_excluded_listing, platform: "iosys", external_id: "gone")

    get path
    assert_schema_conform(200)
    # 収集結果が残っていない出品は、名前・商品ページ・画像を null で返す
    expect(response.parsed_body.fetch("excluded_listings")).to match(
      [
        include("id" => gone.id, "name" => nil, "product_url" => nil, "thumbnail_url" => nil),
        include("id" => id, "name" => "new", "product_url" => "https://jp.mercari.com/item/m1",
                "thumbnail_url" => "https://example.com/m1.jpg")
      ]
    )

    delete "#{path}/#{id}"
    assert_schema_conform(200)
    expect(ProductMonitoring::ExcludedListing.pluck(:id)).to eq([gone.id])
  end

  it "対象外のサイトと空の出品IDは理由を付けて 400、同じ組は 409、無い登録の解除は 404 を返すこと" do
    post path, params: { platform: "unknown", external_id: "a" }, as: :json
    assert_schema_conform(400)
    expect(response.parsed_body.dig("error", "message")).to eq("サイトの指定が不正です")
    post path, params: { platform: "mercari", external_id: " " }, as: :json
    assert_schema_conform(400)
    expect(response.parsed_body.dig("error", "message")).to eq("出品IDの指定が不正です")

    create(:product_monitoring_excluded_listing, platform: "mercari", external_id: "m1")
    post path, params: { platform: "mercari", external_id: "m1" }, as: :json
    assert_schema_conform(409)
    delete "#{path}/0"
    assert_schema_conform(404)
  end

  it "空白だけの id の解除は 404 を返すこと" do
    delete "#{path}/%20"
    assert_response_schema_confirm(404)
  end

  it "登録すると別の収集設定の同じ出品も一覧・監視の表示・取引から外し、収集結果は消さず、解除すると戻すこと" do
    monitor = create(:product_monitoring_monitor)
    sold_at = Time.current.change(usec: 0)
    results = Array.new(2) do
      create(:product_monitoring_crawl_result, platform: "mercari", external_id: "m1", sold: true, sold_at:)
    end
    other = create(:product_monitoring_crawl_result, platform: "mercari", external_id: "m2", sold: true, sold_at:)
    shown = lambda do
      get "/api/v1/product_monitoring/crawl_results"
      assert_schema_conform(200)
      listed = response.parsed_body.fetch("crawl_results").pluck("id")
      get "/api/v1/product_monitoring/monitors/#{monitor.id}/crawl_results"
      assert_schema_conform(200)
      monitored = response.parsed_body.fetch("crawl_results").pluck("id")
      get "/api/v1/product_monitoring/monitors/#{monitor.id}/transactions",
          params: { start_date: Time.zone.today, end_date: Time.zone.today }
      assert_schema_conform(200)
      [listed, monitored, response.parsed_body.fetch("transactions").pluck("id")]
    end

    post path, params: { platform: "mercari", external_id: "m1" }, as: :json
    id = response.parsed_body.fetch("id")
    expect(shown.call).to all(eq([other.id]))
    expect(ProductMonitoring::CrawlResult.where(id: results.map(&:id)).count).to eq(2)

    delete "#{path}/#{id}"
    listed, monitored, transactions = shown.call
    expect(listed).to contain_exactly(other.id, *results.map(&:id))
    external_ids = ->(ids) { ProductMonitoring::CrawlResult.where(id: ids).map(&:external_id) }
    expect(external_ids.call(monitored)).to contain_exactly("m1", "m2")
    expect(external_ids.call(transactions)).to contain_exactly("m1", "m2")
  end
end
