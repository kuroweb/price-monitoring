require "rails_helper"

RSpec.describe ProductMonitoring::Crawling::YahooFleamarket::ListPage::Syncer do
  let(:detail_job) { ProductMonitoring::Crawling::YahooFleamarket::DetailPage::SyncJob }
  let(:setting) { create(:product_monitoring_crawl_setting) }
  let(:listings) { [] }
  let(:complete) { true }

  before do
    allow(ProductMonitoring::Crawling::YahooFleamarket::ListPage::Crawler).to receive(:call) do
      { listings: listings.map { |listing| listing.merge(platform: "yahoo_fleamarket") }, complete: }
    end
    allow(detail_job).to receive(:perform_async)
  end

  def listing(id, **attributes)
    create(:product_monitoring_crawl_result, crawl_setting: setting, platform: "yahoo_fleamarket", external_id: id,
                                             **attributes)
  end

  it "一覧から消えた出品と一覧で初めて売り切れになった出品を確かめること" do
    listing("missing-yahoo", sold: false, updated_at: 4.hours.ago)
    listings << { external_id: "sold-yahoo", price: 100, name: "Phone",
                  product_url: "https://paypayfleamarket.yahoo.co.jp/item/sold-yahoo", sold: true }
    described_class.call(crawl_setting: setting)
    expect(detail_job).to have_received(:perform_async).with("missing-yahoo")
    expect(detail_job).to have_received(:perform_async).with("sold-yahoo")
  end

  it "一覧から消えた出品が上限を超えても、一覧で初めて売り切れになった出品を先に確かめること" do
    stub_const("#{described_class}::MAX_DETAIL_JOBS", 1)
    listing("missing-yahoo", sold: false, updated_at: 4.hours.ago)
    listings << { external_id: "sold-yahoo", price: 100, name: "Phone",
                  product_url: "https://paypayfleamarket.yahoo.co.jp/item/sold-yahoo", sold: true }
    described_class.call(crawl_setting: setting)
    expect(detail_job).to have_received(:perform_async).once
    expect(detail_job).to have_received(:perform_async).with("sold-yahoo")
  end

  it "詳細確認の上限を他サイトと別に数えること" do
    stub_const("#{described_class}::MAX_DETAIL_JOBS", 1)
    listing("old-yahoo", sold: false, updated_at: 6.days.ago)
    listing("new-yahoo", sold: false, updated_at: 4.days.ago)
    create(:product_monitoring_crawl_result, crawl_setting: setting, platform: "mercari", external_id: "old-mercari",
                                             sold: false, updated_at: 7.days.ago)
    described_class.call(crawl_setting: setting)
    expect(detail_job).to have_received(:perform_async).once
    expect(detail_job).to have_received(:perform_async).with("old-yahoo")
  end

  it "同じ出品IDの別サイトの行の内容と販売状態を変えず、別の行として保存すること" do
    others = [
      listing("dup-sold", platform: "mercari", name: "Phone other", sold: false),
      listing("dup-unknown", platform: "mercari", name: "Phone other", sold: nil)
    ]
    listings << { external_id: "dup-sold", price: 999, name: "Phone", sold: true,
                  product_url: "https://paypayfleamarket.yahoo.co.jp/item/dup-sold" }
    listings << { external_id: "dup-unknown", price: 999, name: "Phone", sold: false,
                  product_url: "https://paypayfleamarket.yahoo.co.jp/item/dup-unknown" }

    expect { described_class.call(crawl_setting: setting) }
      .not_to(change { others.map { |other| other.reload.attributes } })
    expect(setting.crawl_results.where(platform: "yahoo_fleamarket").pluck(:external_id, :price, :sold))
      .to contain_exactly(["dup-sold", 999, true], ["dup-unknown", 999, false])
  end

  it "一覧で分かった出品者IDを保存し、更新日時は進めず、一覧で分からないときは既知の出品者IDを空で上書きしないこと" do
    found = { external_id: "with-seller", price: 100, name: "Phone", sold: false,
              product_url: "https://paypayfleamarket.yahoo.co.jp/item/with-seller" }
    listings << found.merge(seller_id: "Seller_1")
    described_class.call(crawl_setting: setting)
    saved = setting.crawl_results.find_by!(external_id: "with-seller")
    expect(saved.seller_id).to eq("Seller_1")

    checked_at = 4.hours.ago.change(usec: 0)
    saved.update_columns(seller_id: nil, updated_at: checked_at) # rubocop:disable Rails/SkipsModelValidations
    described_class.call(crawl_setting: setting)
    expect(saved.reload).to have_attributes(seller_id: "Seller_1", updated_at: checked_at)

    listings[-1] = found.merge(seller_id: nil)
    described_class.call(crawl_setting: setting)
    expect(saved.reload.seller_id).to eq("Seller_1")
  end

  it "保存条件に合い価格のある出品だけを、一覧の内容で保存すること" do
    setting.update!(required_keywords: ["phone"])
    listings << { external_id: "a", name: "Phone blue", price: 100, sold: false,
                  product_url: "https://paypayfleamarket.yahoo.co.jp/item/a",
                  thumbnail_url: "https://auctions.c.yimg.jp/a.jpg", seller_id: "Seller_1" }
    listings << { external_id: "unmatched", name: "Case", price: 100, sold: false,
                  product_url: "https://paypayfleamarket.yahoo.co.jp/item/unmatched" }
    listings << { external_id: "unpriced", name: "Phone", price: nil, sold: false,
                  product_url: "https://paypayfleamarket.yahoo.co.jp/item/unpriced" }

    described_class.call(crawl_setting: setting)

    expect(setting.crawl_results.sole).to have_attributes(
      platform: "yahoo_fleamarket", external_id: "a", name: "Phone blue", price: 100,
      product_url: "https://paypayfleamarket.yahoo.co.jp/item/a", thumbnail_url: "https://auctions.c.yimg.jp/a.jpg",
      sold: false, sold_at: nil, ends_at: nil, buyout_price: nil, seller_id: "Seller_1"
    )
  end

  it "一覧から消えた出品と売れた日のない出品は、3時間待ってから確かめ、販売状態は変えないこと" do
    recent = [listing("recent-missing", sold: false, updated_at: 2.hours.ago),
              listing("recent-undated", sold: true, updated_at: 2.hours.ago)]
    old = [listing("old-missing", sold: false, updated_at: 4.hours.ago),
           listing("old-undated", sold: true, updated_at: 4.hours.ago)]

    expect { described_class.call(crawl_setting: setting) }
      .not_to(change { (recent + old).map { |result| result.reload.attributes } })

    expect(detail_job).to have_received(:perform_async).twice
    expect(detail_job).to have_received(:perform_async).with("old-missing")
    expect(detail_job).to have_received(:perform_async).with("old-undated")
  end

  context "一覧の取得に失敗したURLがあるとき" do
    let(:complete) { false }

    it "一覧から消えた出品は確かめず、売れた日のない出品だけを確かめること" do
      listing("missing", sold: false, updated_at: 4.hours.ago)
      listing("undated", sold: true, updated_at: 4.hours.ago)

      described_class.call(crawl_setting: setting)

      expect(detail_job).to have_received(:perform_async).once.with("undated")
    end
  end
end
