require "rails_helper"

RSpec.describe ProductMonitoring::Crawling::Janpara::ListPage::Syncer do
  include ActiveSupport::Testing::TimeHelpers

  let(:setting) { create(:product_monitoring_crawl_setting) }
  let(:listings) { [] }
  let(:complete) { true }

  before do
    allow(ProductMonitoring::Crawling::Janpara::ListPage::Crawler).to receive(:call) do
      { listings: listings.map { |listing| listing.merge(platform: "janpara") }, complete: }
    end
  end

  def listing(id, **attributes)
    create(:product_monitoring_crawl_result, crawl_setting: setting, platform: "janpara",
                                             external_id: id, name: "Phone",
                                             **attributes)
  end

  it "保存条件に合い価格のある出品だけを、一覧の内容で保存すること" do
    setting.update!(required_keywords: ["phone"])
    listings << { external_id: "a", name: "Phone blue", price: 100, sold: false,
                  product_url: "https://www.janpara.co.jp/sale/search/detail/?ITMCODE=1",
                  thumbnail_url: "https://www.janpara.co.jp/a.jpg" }
    listings << { external_id: "unmatched", name: "Case", price: 100, sold: false,
                  product_url: "https://www.janpara.co.jp/sale/search/detail/?ITMCODE=2" }
    listings << { external_id: "unpriced", name: "Phone", price: nil, sold: false,
                  product_url: "https://www.janpara.co.jp/sale/search/detail/?ITMCODE=3" }

    described_class.call(crawl_setting: setting)

    expect(setting.crawl_results.sole).to have_attributes(
      platform: "janpara", external_id: "a", name: "Phone blue", price: 100,
      product_url: "https://www.janpara.co.jp/sale/search/detail/?ITMCODE=1",
      thumbnail_url: "https://www.janpara.co.jp/a.jpg",
      sold: false, sold_at: nil, ends_at: nil, buyout_price: nil, seller_id: nil
    )
  end

  it "一覧で価格のない売り切れの出品をすぐ売り切れにし、日時と他サイトは変えないこと" do
    updated_at = 1.hour.ago.change(usec: 0)
    saved = listing("ITMCODE=313448", sold: false, updated_at:)
    other = create(:product_monitoring_crawl_result, crawl_setting: setting, platform: "iosys",
                                                     external_id: "ITMCODE=313448", sold: false)
    listings << { external_id: "ITMCODE=313448", name: "Phone", price: nil, sold: true }

    described_class.call(crawl_setting: setting)

    expect(saved.reload).to have_attributes(sold: true, sold_at: nil, updated_at:, recency_at: nil)
    expect(other.reload.sold).to be false
  end

  it "一覧から消えた古い出品を売り切れにし、価格がなくても一覧にある出品と他サイトは変えないこと" do
    updated_at = 4.hours.ago.change(usec: 0)
    missing = listing("jp-missing", sold: false, updated_at:)
    unpriced = listing("jp-unpriced", sold: false, updated_at:)
    other = create(:product_monitoring_crawl_result, crawl_setting: setting, platform: "iosys",
                                                     external_id: "iosys-kept",
                                                     name: "Phone", sold: false, updated_at:)
    listings << { external_id: "jp-unpriced", name: "Phone", price: nil, sold: false,
                  product_url: "https://www.janpara.co.jp/sale/search/detail/?ITMCODE=1" }

    described_class.call(crawl_setting: setting)

    expect(missing.reload).to have_attributes(sold: true, sold_at: nil, recency_at: nil)
    expect(missing.updated_at).to be_within(1.second).of(updated_at)
    expect(unpriced.reload.sold).to be false
    expect(other.reload.sold).to be false
  end

  it "同じ出品IDの別サイトの行の内容と販売状態を変えず、別の行として保存すること" do
    others = [
      create(:product_monitoring_crawl_result, crawl_setting: setting, platform: "iosys", external_id: "dup-sold",
                                               name: "Phone other", sold: false),
      create(:product_monitoring_crawl_result, crawl_setting: setting, platform: "iosys", external_id: "dup-unknown",
                                               name: "Phone other", sold: nil)
    ]
    listings << { external_id: "dup-sold", name: "Phone", price: 999, sold: true,
                  product_url: "https://www.janpara.co.jp/sale/search/detail/?ITMCODE=1" }
    listings << { external_id: "dup-unknown", name: "Phone", price: 999, sold: false,
                  product_url: "https://www.janpara.co.jp/sale/search/detail/?ITMCODE=2" }

    expect { described_class.call(crawl_setting: setting) }
      .not_to(change { others.map { |other| other.reload.attributes } })
    expect(setting.crawl_results.where(platform: "janpara").pluck(:external_id, :price, :sold))
      .to contain_exactly(["dup-sold", 999, true], ["dup-unknown", 999, false])
  end

  it "最終更新から3時間未満の出品は売り切れにしないこと" do
    saved = listing("jp-recent", sold: false, updated_at: 2.hours.ago)
    described_class.call(crawl_setting: setting)
    expect(saved.reload.sold).to be false
  end

  it "一覧にある出品は売り切れでも販売中に戻し、売れた日は保つこと" do
    sold_at = 2.days.ago.change(usec: 0)
    saved = listing("jp-visible", sold: true, sold_at:, updated_at: 1.hour.ago)
    listings << { external_id: "jp-visible", name: "Phone blue", price: 100, sold: false,
                  product_url: "https://www.janpara.co.jp/sale/search/detail/?SRCODE=1" }

    described_class.call(crawl_setting: setting)

    expect(saved.reload).to have_attributes(sold: false, sold_at:, recency_at: saved.created_at)
  end

  it "同じ出品が両方の状態で返る場合は販売中を優先すること" do
    saved = listing("jp-both", sold: true)
    listings << { external_id: "jp-both", name: "Phone", price: nil, sold: true }
    listings << { external_id: "jp-both", name: "Phone", price: nil, sold: false }

    described_class.call(crawl_setting: setting)

    expect(saved.reload.sold).to be false
  end

  context "一覧を最後まで取得できなかったとき" do
    let(:complete) { false }

    it "一覧から消えた出品は売り切れにせず、一覧の売り切れ表示は反映すること" do
      missing = listing("jp-missing", sold: false, updated_at: 4.hours.ago)
      visible = listing("jp-visible", sold: false, updated_at: 4.hours.ago)
      listings << { external_id: "jp-visible", name: "Phone", price: nil, sold: true }

      described_class.call(crawl_setting: setting)

      expect(missing.reload.sold).to be false
      expect(visible.reload.sold).to be true
    end
  end

  describe "内容の変わらない出品が一覧から消えたとき" do
    let(:interval) { 1.hour }
    let(:setting) { create(:product_monitoring_crawl_setting, crawl_interval_minutes: interval.in_minutes.to_i) }
    let(:monitor) { ProductMonitoring::Monitor.create!(name: "phone", enabled: true) }
    let(:webhook) { "https://discord.com/api/webhooks/123/token" }
    let(:cheapest) do
      { external_id: "jp-cheapest", name: "Phone", price: 100, sold: false,
        product_url: "https://www.janpara.co.jp/sale/search/detail/?SRCODE=1" }
    end
    let(:listings) do
      [cheapest, { external_id: "jp-other", name: "Phone", price: 150, sold: false,
                   product_url: "https://www.janpara.co.jp/sale/search/detail/?SRCODE=2" }]
    end
    let!(:request) { stub_request(:post, webhook).to_return(status: 204) }

    before do
      stub_const("ENV", ENV.to_hash.merge("PRODUCT_MONITORING_DISCORD_WEBHOOK_URL" => webhook))
      travel_to Time.current.change(usec: 0)
      4.times do
        described_class.call(crawl_setting: setting)
        ProductMonitoring::Notification::LowestPriceNotifier.call(monitor:)
        travel interval
      end
      listings.delete(cheapest)
    end

    def cheapest_sold
      setting.crawl_results.find_by!(external_id: "jp-cheapest").sold
    end

    it "1回だけ無いときは売り切れにせず、一覧に戻っても最安値通知を送らないこと", :aggregate_failures do
      described_class.call(crawl_setting: setting)
      expect(cheapest_sold).to be false
      ProductMonitoring::Notification::LowestPriceNotifier.call(monitor:)

      travel interval
      listings.unshift(cheapest)
      described_class.call(crawl_setting: setting)
      ProductMonitoring::Notification::LowestPriceNotifier.call(monitor:)

      expect(request).not_to have_been_requested
    end

    it "最後に一覧で見えてから3時間無いままだと売り切れにすること" do
      2.times do
        described_class.call(crawl_setting: setting)
        travel interval
      end
      expect(cheapest_sold).to be false

      described_class.call(crawl_setting: setting)
      expect(cheapest_sold).to be true
    end

    context "取得間隔が3時間以上のとき" do
      let(:interval) { 1.day }

      it "1回だけ無いときは売り切れにせず、2回続けて無いと売り切れにすること" do
        described_class.call(crawl_setting: setting)
        expect(cheapest_sold).to be false

        travel interval
        described_class.call(crawl_setting: setting)
        expect(cheapest_sold).to be true
      end
    end
  end
end
