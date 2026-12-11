require "rails_helper"

RSpec.describe ProductMonitoring::Aggregation::AggregationJob do
  let(:setting) { create(:product_monitoring_monitor) }

  before { allow(ProductMonitoring::Aggregation::AggregateDailyMarketPrices).to receive(:call) }

  it "モニターの日次相場を既定の期間で集計すること" do
    described_class.new.perform(setting.id)

    expect(ProductMonitoring::Aggregation::AggregateDailyMarketPrices).to have_received(:call).with(monitor: setting)
  end

  it "削除された設定をスキップすること" do
    id = setting.id
    setting.destroy!
    described_class.new.perform(id)

    expect(ProductMonitoring::Aggregation::AggregateDailyMarketPrices).not_to have_received(:call)
  end
end
