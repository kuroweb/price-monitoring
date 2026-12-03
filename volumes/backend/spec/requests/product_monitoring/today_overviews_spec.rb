require "rails_helper"

RSpec.describe "今日の値下がりと新着", type: :request do
  it "今日の値下がりと新着をモニターごとに返すこと" do
    monitor = ProductMonitoring::Monitor.create!(name: "phone", required_keywords: ["phone"])
    monitor.lowest_price_drops.create!(previous_price: 200, price: 100)
    result = create(:product_monitoring_crawl_result, name: "phone", sold: false, price: 100)

    get "/api/v1/product_monitoring/today_overview"

    assert_schema_conform(200)
    body = response.parsed_body
    expect(body.fetch("price_drops")).to contain_exactly(
      a_hash_including("monitor" => { "id" => monitor.id, "name" => "phone" }, "previous_price" => 200,
                       "price" => 100, "drop_count" => 1)
    )
    expect(body.dig("price_drops", 0, "crawl_results").pluck("id")).to eq([result.id])
    expect(body.fetch("new_arrivals")).to contain_exactly(
      a_hash_including("monitor" => { "id" => monitor.id, "name" => "phone" }, "count" => 1)
    )
  end

  it "どちらも無いときは空の配列を返すこと" do
    get "/api/v1/product_monitoring/today_overview"

    assert_schema_conform(200)
    expect(response.parsed_body).to include("price_drops" => [], "new_arrivals" => [])
  end
end
