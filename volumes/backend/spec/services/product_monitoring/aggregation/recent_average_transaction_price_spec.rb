require "rails_helper"

RSpec.describe ProductMonitoring::Aggregation::RecentAverageTransactionPrice do
  let(:monitor) { create(:product_monitoring_monitor) }
  let(:latest_date) { Date.new(2026, 11, 30) }

  def save_day(date, price, count)
    monitor.daily_market_prices.create!(date:, average_transaction_price: price, transaction_count: count)
  end

  it "保存した最も新しい日までの30日間を取引件数で重み付けして平均すること" do
    save_day(latest_date - 30, 9_000, 10)
    save_day(latest_date - 29, 1_000, 1)
    (1..28).each { |days| save_day(latest_date - days, nil, 0) }
    save_day(latest_date, 401, 3)

    expect(described_class.call(monitor:)).to eq(551)
  end

  it "ほかのモニターの日次相場を含めないこと" do
    save_day(latest_date, 500, 1)
    create(:product_monitoring_monitor).daily_market_prices.create!(
      date: latest_date, average_transaction_price: 900, transaction_count: 1
    )

    expect(described_class.call(monitor:)).to eq(500)
  end

  it "日次相場が無いか期間内に取引が無いときは nil を返すこと" do
    expect(described_class.call(monitor:)).to be_nil

    save_day(latest_date - 30, 9_000, 1)
    (0..29).each { |days| save_day(latest_date - days, nil, 0) }

    expect(described_class.call(monitor:)).to be_nil
  end
end
