require "rails_helper"

RSpec.describe BackmarketMonitoring::WatchResult do
  it "監視対象に属し、在庫ありなら価格・グレード・スペックを必須とすること" do
    watch_result = create(:backmarket_monitoring_watch_result)

    expect(described_class.table_name).to eq("backmarket_monitoring_watch_results")
    expect(watch_result.watch_target.watch_results).to eq([watch_result])
    expect(build(:backmarket_monitoring_watch_result, cpu: nil)).not_to be_valid
    expect(build(:backmarket_monitoring_watch_result, :out_of_stock)).to be_valid
    expect(build(:backmarket_monitoring_watch_result, stock_status: "unknown")).not_to be_valid
  end

  it "取得日時を除く項目がすべて同じときだけ、同じ値とすること" do
    watch_result = build(:backmarket_monitoring_watch_result, crawled_at: 1.day.ago)

    expect(watch_result.same_values?(build(:backmarket_monitoring_watch_result))).to be(true)
    expect(watch_result.same_values?(build(:backmarket_monitoring_watch_result, price: 99_999))).to be(false)
    expect(watch_result.same_values?(build(:backmarket_monitoring_watch_result, :out_of_stock))).to be(false)
  end
end
