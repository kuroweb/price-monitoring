require "rails_helper"

RSpec.describe BackmarketMonitoring::WatchTarget do
  it "名前と URL を必須とし、削除すると取得結果も消すこと" do
    expect(described_class.new).not_to be_valid
    watch_result = create(:backmarket_monitoring_watch_result)

    watch_result.watch_target.destroy!

    expect(described_class.table_name).to eq("backmarket_monitoring_watch_targets")
    expect(BackmarketMonitoring::WatchResult).not_to exist
  end
end
