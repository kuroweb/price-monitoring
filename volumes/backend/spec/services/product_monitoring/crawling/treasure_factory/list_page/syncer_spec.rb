require "rails_helper"

RSpec.describe ProductMonitoring::Crawling::TreasureFactory::ListPage::Syncer do
  let(:crawl_setting) { create(:product_monitoring_crawl_setting) }
  let(:listings) { [] }

  before do
    allow(ProductMonitoring::Crawling::TreasureFactory::ListPage::Crawler).to receive(:call) do
      listings.map { |listing| listing.merge(platform: "treasure_factory") }
    end
  end

  it "同じ出品IDの別サイトの行の内容と販売状態を変えず、別の行として保存すること" do
    other = create(:product_monitoring_crawl_result, crawl_setting:, platform: "iosys", external_id: "dup",
                                                     name: "Phone other", sold: nil)
    listings << { external_id: "dup", name: "Phone", price: 999,
                  product_url: "https://ec.treasure-f.com/item/dup", sold: false }

    expect { described_class.call(crawl_setting:) }.not_to(change { other.reload.attributes })
    expect(crawl_setting.crawl_results.where(platform: "treasure_factory").pluck(:external_id, :price, :sold))
      .to contain_exactly(["dup", 999, false])
  end

  it "保存条件に合い価格のある出品だけを、一覧の内容で販売中として保存すること" do
    crawl_setting.update!(required_keywords: ["phone"])
    listings << { external_id: "a", name: "Phone blue", price: 100, sold: false,
                  product_url: "https://ec.treasure-f.com/item/a", thumbnail_url: "https://ec.treasure-f.com/a.jpg" }
    listings << { external_id: "unmatched", name: "Case", price: 100, sold: false,
                  product_url: "https://ec.treasure-f.com/item/unmatched" }
    listings << { external_id: "unpriced", name: "Phone", price: nil, sold: false,
                  product_url: "https://ec.treasure-f.com/item/unpriced" }

    described_class.call(crawl_setting:)

    saved = crawl_setting.crawl_results.sole
    expect(saved).to have_attributes(
      platform: "treasure_factory", external_id: "a", name: "Phone blue", price: 100,
      product_url: "https://ec.treasure-f.com/item/a", thumbnail_url: "https://ec.treasure-f.com/a.jpg",
      sold: false, sold_at: nil, ends_at: nil, buyout_price: nil, seller_id: nil
    )
    expect(saved.recency_at).to be_within(5.seconds).of(saved.created_at)
  end

  it "内容が変わったときだけ更新日時を進め、初めて保存した日時と並び時刻は変えないこと" do
    saved_at = 2.days.ago.change(usec: 0)
    same, changed = %w[same changed].map do |id|
      create(:product_monitoring_crawl_result, crawl_setting:, platform: "treasure_factory", external_id: id,
                                               name: "Phone", price: 100, sold: false,
                                               product_url: "https://ec.treasure-f.com/item/#{id}",
                                               created_at: saved_at, updated_at: saved_at, recency_at: saved_at)
    end
    listings << { external_id: "same", name: "Phone", price: 100, sold: false,
                  product_url: "https://ec.treasure-f.com/item/same" }
    listings << { external_id: "changed", name: "Phone", price: 90, sold: false,
                  product_url: "https://ec.treasure-f.com/item/changed" }

    described_class.call(crawl_setting:)

    expect(same.reload).to have_attributes(price: 100, updated_at: saved_at, created_at: saved_at, recency_at: saved_at)
    expect(changed.reload).to have_attributes(price: 90, created_at: saved_at, recency_at: saved_at)
    expect(changed.updated_at).to be > 1.hour.ago
  end

  it "一覧から消えた出品は、時間が経っても変えずに残すこと" do
    missing = create(:product_monitoring_crawl_result, crawl_setting:, platform: "treasure_factory",
                                                       external_id: "missing", sold: false, updated_at: 30.days.ago)

    expect { described_class.call(crawl_setting:) }.not_to(change { missing.reload.attributes })
  end

  it "販売状態が不明の出品は販売中にし、売り切れの出品は一覧にあっても売り切れのままにすること" do
    unknown, sold = { "unknown" => nil, "sold" => true }.map do |id, state|
      create(:product_monitoring_crawl_result, crawl_setting:, platform: "treasure_factory", external_id: id,
                                               sold: state)
    end
    %w[unknown sold].each do |id|
      listings << { external_id: id, name: "Phone", price: 100, sold: false,
                    product_url: "https://ec.treasure-f.com/item/#{id}" }
    end

    described_class.call(crawl_setting:)

    expect([unknown, sold].map { |result| result.reload.sold }).to eq([false, true])
  end

  it "保存条件に合わなくなった出品を削除すること" do
    crawl_setting.update!(required_keywords: ["phone"])
    create(:product_monitoring_crawl_result, crawl_setting:, platform: "treasure_factory", name: "Case")

    described_class.call(crawl_setting:)

    expect(crawl_setting.crawl_results).to be_empty
  end
end
