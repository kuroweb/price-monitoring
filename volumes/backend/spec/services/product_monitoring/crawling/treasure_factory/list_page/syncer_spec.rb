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
end
