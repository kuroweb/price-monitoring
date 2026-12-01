require "rails_helper"

RSpec.describe BackmarketMonitoring::WatchResult do
  it "出品ごとに最新の収集結果を選ぶこと" do
    target = create(:backmarket_monitoring_watch_target)
    create(:backmarket_monitoring_watch_result, watch_target: target, listing_id: 1, price: 200_000)
    latest = create(:backmarket_monitoring_watch_result, watch_target: target, listing_id: 1, price: 190_000)
    other = create(:backmarket_monitoring_watch_result, watch_target: target, listing_id: 2)
    create(:backmarket_monitoring_watch_result, listing_id: 1)

    expect(target.watch_results.latest_per_listing).to contain_exactly(latest, other)
  end

  it "取得日時を除く項目がすべて同じときだけ、同じ値とすること" do
    result = build(:backmarket_monitoring_watch_result, crawled_at: 1.day.ago)

    expect(result.same_values?(build(:backmarket_monitoring_watch_result))).to be(true)
    expect(result.same_values?(build(:backmarket_monitoring_watch_result, stock: 3))).to be(false)
    expect(result.same_values?(build(:backmarket_monitoring_watch_result, price: 189_000))).to be(false)
  end
end
