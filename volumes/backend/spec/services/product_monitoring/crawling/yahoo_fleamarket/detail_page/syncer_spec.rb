require "rails_helper"

RSpec.describe ProductMonitoring::Crawling::YahooFleamarket::DetailPage::Syncer do
  def stub_detail(detail)
    allow(ProductMonitoring::Crawling::YahooFleamarket::DetailPage::Crawler).to receive(:call)
      .with(external_id: "z1").and_return(detail)
  end

  it "売れた日を書いた行の並び時刻も売れた日にすること" do
    sold_at = Time.zone.parse("2026-11-09 00:00:00")
    result = create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "z1", sold: false,
                                                      recency_at: 3.days.ago)
    stub_detail(sold: true, sold_at:)

    described_class.call(external_id: "z1")

    expect(result.reload).to have_attributes(sold: true, sold_at:, recency_at: sold_at)
  end

  it "売れた日のない売り切れは並び時刻を空にすること" do
    result = create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "z1", sold: false,
                                                      recency_at: 3.days.ago)
    stub_detail(sold: true)

    described_class.call(external_id: "z1")

    expect(result.reload).to have_attributes(sold: true, sold_at: nil, recency_at: nil)
  end

  it "既に売れた日がある行は、詳細で売れた日が取れなくても並び時刻を売れた日のままにすること" do
    sold_at = Time.zone.parse("2026-11-09 00:00:00")
    result = create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "z1", sold: true,
                                                      sold_at:, recency_at: sold_at)
    stub_detail(sold: true)

    described_class.call(external_id: "z1")

    expect(result.reload).to have_attributes(sold: true, sold_at:, recency_at: sold_at)
  end

  it "売れた日が既にある行は、詳細の売れた日で上書きしないこと" do
    sold_at = Time.zone.parse("2026-11-09 00:00:00")
    result = create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "z1", sold: true,
                                                      sold_at:, recency_at: sold_at)
    stub_detail(sold: true, sold_at: Time.zone.parse("2026-11-12 00:00:00"))

    described_class.call(external_id: "z1")

    expect(result.reload).to have_attributes(sold: true, sold_at:, recency_at: sold_at)
  end

  it "詳細で販売中だった出品は販売中に戻し、並び時刻を初めて保存した日時にすること" do
    created_at = 5.days.ago.change(usec: 0)
    result = create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "z1", sold: true,
                                                      created_at:, updated_at: created_at)
    stub_detail(sold: false)

    described_class.call(external_id: "z1")

    expect(result.reload).to have_attributes(sold: false, recency_at: created_at)
    expect(result.updated_at).to be > 1.hour.ago
  end

  it "詳細で販売状態を判定できない出品は、更新日時だけを進めること" do
    result = create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "z1", sold: false,
                                                      updated_at: 4.hours.ago)
    stub_detail({})

    expect { described_class.call(external_id: "z1") }
      .not_to(change { result.reload.attributes.except("updated_at") })
    expect(result.updated_at).to be > 1.hour.ago
  end

  it "詳細で分かった販売状態を、同じ出品を持つすべての収集設定に書き、別サイトの行は変えないこと" do
    results = create_list(:product_monitoring_crawl_result, 2, platform: "yahoo_fleamarket", external_id: "z1",
                                                               sold: false)
    other_site = create(:product_monitoring_crawl_result, platform: "iosys", external_id: "z1", sold: false)
    stub_detail(sold: true)

    expect { described_class.call(external_id: "z1") }.not_to(change { other_site.reload.attributes })
    expect(results.map { |result| result.reload.sold }).to eq([true, true])
  end

  it "収集結果に無い出品の詳細は取得しないこと" do
    stub_detail(sold: true)

    described_class.call(external_id: "z1")

    expect(ProductMonitoring::Crawling::YahooFleamarket::DetailPage::Crawler).not_to have_received(:call)
  end
end
