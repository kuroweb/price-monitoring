module ProductMonitoring
  class CrawlSetting
    class Matcher
      def self.call(...)
        new(...).call
      end

      def initialize(crawl_setting:, listing:)
        @crawl_setting = crawl_setting
        @listing = listing
      end

      def call
        price_match? && keywords_match?
      end

      private

      attr_reader :crawl_setting, :listing

      def price_match?
        min_price = crawl_setting.min_price
        max_price = crawl_setting.max_price
        return true if min_price.nil? && max_price.nil?

        price = listing[:price]
        return false if price.nil?

        (min_price.nil? || price >= min_price) && (max_price.nil? || price <= max_price)
      end

      def keywords_match?
        required = ProductMonitoring::CrawlResult.normalize_keywords(crawl_setting.required_keywords)
        excluded = ProductMonitoring::CrawlResult.normalize_keywords(crawl_setting.negative_keywords)
        return true if required.empty? && excluded.empty?

        name = ProductMonitoring::CrawlResult.normalize_for_match(listing[:name])
        required.all? { |word| name.include?(word) } && excluded.none? { |word| name.include?(word) }
      end
    end
  end
end
