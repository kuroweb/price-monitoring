require "rails_helper"

RSpec.describe ProductMonitoring::Search::TodayOverview do
  include ActiveSupport::Testing::TimeHelpers

  let(:now) { Time.zone.local(2026, 12, 3, 15, 0, 0) }
  let(:today) { now.beginning_of_day }
  let!(:phone) { ProductMonitoring::Monitor.create!(name: "phone", required_keywords: ["phone"]) }
  let!(:tablet) { ProductMonitoring::Monitor.create!(name: "tablet", required_keywords: ["tablet"]) }

  def save_result(at, **attributes)
    travel_to(at) { create(:product_monitoring_crawl_result, sold: false, **attributes) }
  end

  def record_drop(monitor, at, previous_price, price)
    travel_to(at) { monitor.lowest_price_drops.create!(previous_price:, price:) }
  end

  def overview
    travel_to(now) { described_class.call }
  end

  it "今日の0時を日本時間で区切ること" do
    expect(overview.since).to eq(Time.zone.parse("2026-12-03 00:00:00 +09:00"))
  end

  it "今日値下がりしたモニターだけを、今日最後の値下がりの前後と回数、今の最安値の出品とともに返すこと" do
    record_drop(phone, today - 1.minute, 300, 200)
    record_drop(phone, today + 1.hour, 100, 90)
    record_drop(phone, today + 2.hours, 120, 110)
    record_drop(tablet, today - 1.hour, 500, 400)
    cheapest = save_result(today - 1.day, name: "phone", price: 110)
    save_result(today - 1.day, name: "phone", price: 150)

    drops = overview.price_drops
    expect(drops.size).to eq(1)
    expect(drops.first).to have_attributes(monitor: phone, previous_price: 120, price: 110, drop_count: 2,
                                           dropped_at: today + 2.hours, listings: [cheapest])
  end

  it "今日初めて保存された販売中の出品を、新着通知と同じ規則でモニターごとに件数付きで返すこと" do
    save_result(today - 1.hour, name: "phone old", external_id: "relisted")
    save_result(today + 1.hour, name: "phone relisted", external_id: "relisted")
    first = save_result(today + 1.hour, name: "phone first")
    second = save_result(today + 2.hours, name: "phone second")
    save_result(today + 3.hours, name: "phone sold", sold: true, sold_at: today + 3.hours)
    save_result(today + 3.hours, name: "phone excluded").tap do |result|
      ProductMonitoring::ExcludedListing.create!(result.slice(:platform, :external_id))
    end

    arrivals = overview.new_arrivals
    expect(arrivals.size).to eq(1)
    expect(arrivals.first).to have_attributes(monitor: phone, total: 2, listings: [second, first])
  end

  it "新着の出品は最大8件にし、件数は全件を数えること" do
    9.times { |i| save_result(today + (i + 1).minutes, name: "tablet #{i}") }
    arrival = overview.new_arrivals.first
    expect(arrival).to have_attributes(monitor: tablet, total: 9)
    expect(arrival.listings.size).to eq(8)
  end

  it "どちらも無いときは空の配列を返すこと" do
    expect(overview).to have_attributes(price_drops: [], new_arrivals: [])
  end
end
