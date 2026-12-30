require "rails_helper"

RSpec.describe BackmarketMonitoring::WatchTarget do
  it "取得間隔の既定が1時間であること" do
    expect(described_class.new.crawl_interval_minutes).to eq(60)
  end

  it "削除すると収集結果も消えること" do
    watch_result = create(:backmarket_monitoring_watch_result)

    watch_result.watch_target.destroy!

    expect(described_class.table_name).to eq("backmarket_monitoring_watch_targets")
    expect(BackmarketMonitoring::WatchResult).not_to exist
  end
end
