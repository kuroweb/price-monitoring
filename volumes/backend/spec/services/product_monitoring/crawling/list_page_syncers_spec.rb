require "rails_helper"

RSpec.describe "一覧の保存の正規化した出品名" do # rubocop:disable RSpec/DescribeClass
  # 一覧の取得結果を配列で返すサイトと、取得しきれたかを添えて返すサイトがある
  syncers = {
    "iosys" => [ProductMonitoring::Crawling::Iosys::ListPage, true],
    "janpara" => [ProductMonitoring::Crawling::Janpara::ListPage, true],
    "mercari" => [ProductMonitoring::Crawling::Mercari::ListPage, true],
    "treasure_factory" => [ProductMonitoring::Crawling::TreasureFactory::ListPage, false],
    "yahoo_auction" => [ProductMonitoring::Crawling::YahooAuction::ListPage, false],
    "yahoo_fleamarket" => [ProductMonitoring::Crawling::YahooFleamarket::ListPage, true]
  }

  syncers.each do |platform, (list_page, with_complete)|
    it "#{platform} は新しい出品と出品名が変わった出品の正規化した出品名を保存すること" do
      crawl_setting = create(:product_monitoring_crawl_setting)
      existing = create(:product_monitoring_crawl_result, crawl_setting:, platform:, external_id: "a",
                                                          name: "Phone old")
      listings = [
        { platform:, external_id: "a", name: "ｉＰｈｏｎｅ　15 Pro", price: 100, product_url: "https://example.com/a",
          sold: false },
        { platform:, external_id: "b", name: "Pixel 8", price: 100, product_url: "https://example.com/b", sold: false }
      ]
      allow(list_page::Crawler).to receive(:call).and_return(with_complete ? { listings:, complete: true } : listings)

      list_page::Syncer.call(crawl_setting:)

      expect(existing.reload.normalized_name).to eq("iphone15pro")
      expect(crawl_setting.crawl_results.find_by!(external_id: "b").normalized_name).to eq("pixel8")
    end
  end
end
