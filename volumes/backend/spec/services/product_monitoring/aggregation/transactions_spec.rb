require "rails_helper"

RSpec.describe ProductMonitoring::Aggregation::Transactions do
  let(:date) { Date.new(2026, 11, 1) }

  def bought(**attributes)
    create(:product_monitoring_crawl_result, sold: true, sold_at: date.in_time_zone.change(hour: 12), **attributes)
  end

  def transactions(**condition)
    monitor = create(:product_monitoring_monitor, **condition)
    described_class.call(monitor:, start_date: date, end_date: date)
  end

  it "価格帯の上下限を含め、範囲外の取引を返さないこと" do
    below = bought(name: "phone", price: 99)
    lower = bought(name: "phone", price: 100)
    upper = bought(name: "phone", price: 200)
    above = bought(name: "phone", price: 201)

    expect(transactions(min_price: 100, max_price: 200)).to eq([lower, upper])
    expect(transactions(min_price: 200)).to eq([upper, above])
    expect(transactions(max_price: 100)).to eq([below, lower])
  end

  it "語句を正規化した出品名で判定し、正規化した出品名が空の行も出品名で判定すること" do
    full_width = bought(name: "ｉＰｈｏｎｅ 15")
    unknown = bought(name: "iPhone 15", normalized_name: nil)
    bought(name: "iPhone 15 ケース")
    bought(name: "iPhone 15 ケース", normalized_name: nil)
    bought(name: "Pixel 8")

    expect(transactions(required_keywords: ["iphone15"], negative_keywords: ["ケース"])).to eq([full_width, unknown])
  end
end
