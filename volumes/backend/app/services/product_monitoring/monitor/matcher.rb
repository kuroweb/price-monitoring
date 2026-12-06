module ProductMonitoring
  class Monitor
    class Matcher
      def self.call(...)
        new(...).call
      end

      def initialize(monitor:, listing:)
        @monitor = monitor
        @listing = listing
      end

      def call
        price_match? && keywords_match?
      end

      private

      attr_reader :monitor, :listing

      def price_match?
        min_price = monitor.min_price
        max_price = monitor.max_price
        return true if min_price.nil? && max_price.nil?

        price = listing[:price]
        return false if price.nil?

        (min_price.nil? || price >= min_price) && (max_price.nil? || price <= max_price)
      end

      def keywords_match?
        required = ProductMonitoring::CrawlResult.normalize_keywords(monitor.required_keywords)
        excluded = ProductMonitoring::CrawlResult.normalize_keywords(monitor.negative_keywords)
        return true if required.empty? && excluded.empty?

        name = ProductMonitoring::CrawlResult.normalize_for_match(listing[:name])
        required.all? { |word| name.include?(word) } && excluded.none? { |word| name.include?(word) }
      end
    end
  end
end
