require "rails_helper"

RSpec.describe ProductMonitoring::CrawlResult do
  describe ".not_excluded_seller" do
    def result(platform, external_id, seller_id, **attributes)
      create(:product_monitoring_crawl_result, platform:, external_id:, seller_id:, **attributes)
    end

    it "除外する出品者の出品を、出品者IDが不明な別の収集設定の同じ出品も含めて除き、出品者IDが不明な出品は残すこと" do
      create(:product_monitoring_excluded_seller, platform: "mercari", seller_id: "Seller_1")
      excluded = result("mercari", "m1", "Seller_1")
      same_listing = result("mercari", "m1", nil)
      unknown = result("mercari", "m2", nil)
      other_seller = result("mercari", "m3", "Seller_2")

      expect(described_class.not_excluded_seller).to contain_exactly(unknown, other_seller)
      expect(described_class.where(id: [excluded.id, same_listing.id]).count).to eq(2)
    end

    it "出品者IDはサイトごとに大文字小文字まで完全一致で照合すること" do
      create(:product_monitoring_excluded_seller, platform: "yahoo_auction", seller_id: "Seller_1")
      excluded = result("yahoo_auction", "a1", "Seller_1")
      case_differs = result("yahoo_auction", "a2", "seller_1")
      prefix = result("yahoo_auction", "a3", "Seller_10")
      other_site = result("yahoo_fleamarket", "a1", "Seller_1")

      expect(described_class.not_excluded_seller).to contain_exactly(case_differs, prefix, other_site)
      expect(described_class.not_excluded_seller).not_to include(excluded)
    end

    it "出品の除外とは独立し、解除すると再び対象になること" do
      seller = create(:product_monitoring_excluded_seller, platform: "mercari", seller_id: "Seller_1")
      listing = result("mercari", "m1", "Seller_1")
      result("mercari", "m2", nil)
      create(:product_monitoring_excluded_listing, platform: "mercari", external_id: "m2")

      expect(described_class.not_excluded_listing.not_excluded_seller).to be_empty
      seller.destroy!
      expect(described_class.not_excluded_listing.not_excluded_seller).to contain_exactly(listing)
      expect(ProductMonitoring::ExcludedListing.where(external_id: "m2")).to exist
    end
  end

  describe ".not_excluded_listing" do
    it "除外した出品を、別の収集設定の同じ出品も含めて除き、サイトが違う同じ出品IDは残すこと" do
      create(:product_monitoring_excluded_listing, platform: "mercari", external_id: "m1")
      excluded = create(:product_monitoring_crawl_result, platform: "mercari", external_id: "m1")
      same_listing = create(:product_monitoring_crawl_result, platform: "mercari", external_id: "m1")
      other_site = create(:product_monitoring_crawl_result, platform: "yahoo_fleamarket", external_id: "m1")
      other_listing = create(:product_monitoring_crawl_result, platform: "mercari", external_id: "m2")

      expect(described_class.not_excluded_listing).to contain_exactly(other_site, other_listing)
      expect(described_class.where(id: [excluded.id, same_listing.id]).count).to eq(2)
    end
  end

  describe ".name_may_match" do
    def result(name, normalized_name: :default)
      attributes = normalized_name == :default ? {} : { normalized_name: }
      create(:product_monitoring_crawl_result, name:, **attributes)
    end

    def monitor(required = [], negative = [])
      ProductMonitoring::Monitor.new(name: "m", required_keywords: required, negative_keywords: negative)
    end

    it "Monitor::Matcher が一致とする行をすべて残し、一致しない行を除くこと" do
      names = ["ｉＰｈｏｎｅ　15 Pro", "iPhone 15 Pro ケース", "iphone15pro", "Pixel 8", "ｱｲﾌｫﾝ 15", "100% 純正",
               "a_b\\c", "ab", "İstanbul", "㍿ロゴ"]
      rows = names.map { |name| result(name) }
      conditions = [[["iPhone 15"], []], [["iphone"], ["ケース"]], [["アイフォン"], []], [["%"], []], [["_"], []],
                    [["\\"], []], [["a_b"], []], [[], %w[pro 8]], [["株式会社"], []], [["i̇stanbul"], []],
                    [["　"], []], [[], []]]
      conditions.each do |required, negative|
        expected = rows.select { |row| ProductMonitoring::Monitor::Matcher.call(monitor: monitor(required, negative), listing: row) }
        expect(described_class.name_may_match(required, negative)).to match_array(expected),
                                                                      "required=#{required} negative=#{negative}"
      end
    end

    it "LIKE の記号を語句の文字として扱うこと" do
      percent = result("100% 純正")
      underscore = result("a_b")
      result("100 純正")
      result("axb")

      expect(described_class.name_may_match(["%純正"], [])).to contain_exactly(percent)
      expect(described_class.name_may_match(["a_b"], [])).to contain_exactly(underscore)
    end

    it "正規化した出品名が空の行は Matcher で判定するために残すこと" do
      unknown = result("Pixel 8", normalized_name: nil)
      result("Pixel 8")

      expect(described_class.name_may_match(["iphone"], [])).to contain_exactly(unknown)
      expect(described_class.name_may_match([], ["pixel"])).to contain_exactly(unknown)
    end
  end
end
