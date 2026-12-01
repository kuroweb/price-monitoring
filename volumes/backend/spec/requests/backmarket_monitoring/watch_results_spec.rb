require "rails_helper"

RSpec.describe "Backmarket モニタリングの取得結果", type: :request do
  it "監視対象ごとに、在庫のある出品の最新の取得結果を安い順に返し、無い監視対象は含めないこと" do
    target = create(:backmarket_monitoring_watch_target)
    create(:backmarket_monitoring_watch_target)
    create(:backmarket_monitoring_watch_result, watch_target: target, listing_id: 1, price: 200_000,
                                                crawled_at: 1.hour.ago)
    cheaper = create(:backmarket_monitoring_watch_result, watch_target: target, listing_id: 1, price: 180_000)
    other = create(:backmarket_monitoring_watch_result, watch_target: target, listing_id: 2, price: 190_000)
    create(:backmarket_monitoring_watch_result, watch_target: target, listing_id: 3, stock: 0)

    get "/api/v1/backmarket_monitoring/watch_results"

    expect(response).to have_http_status(:ok)
    sections = response.parsed_body.fetch("watch_result_sections")
    expect(sections.size).to eq(1)
    expect(sections.first).to include("watch_target_id" => target.id, "watch_target_name" => target.name,
                                      "seller_url" => target.seller_url)
    expect(sections.first.fetch("watch_results").pluck("listing_id", "price")).to eq([[1, 180_000], [2, 190_000]])
    expect(sections.first.fetch("watch_results").first.keys)
      .to match_array(%w[listing_id name description grade price stock product_url crawled_at])
    expect([cheaper, other]).to all(be_persisted)
  end
end
