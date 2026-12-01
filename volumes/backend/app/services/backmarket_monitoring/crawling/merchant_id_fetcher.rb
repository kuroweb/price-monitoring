module BackmarketMonitoring
  module Crawling
    # 検索 API は出品者を数値の merchant_id で絞るが、出品者ページの URL には UUID しか無いため、ページの埋め込みデータから読む
    class MerchantIdFetcher
      class NotFound < StandardError; end

      PATTERN = /"merchant_id:(\d+)"/

      def self.call(...)
        new(...).call
      end

      def initialize(seller_url:)
        @seller_url = seller_url
      end

      def call
        body = Client.fetch(url: seller_url).body
        body[PATTERN, 1]&.to_i || raise(NotFound, "Seller page has no merchant_id")
      end

      private

      attr_reader :seller_url
    end
  end
end
