module BackmarketMonitoring
  module Crawling
    # 商品ページはハイドレーション後にスペックの要素を消すため、サーバーが返した HTML から読む
    class Parser
      class Unparsable < StandardError; end

      IN_STOCK = "http://schema.org/InStock".freeze

      def self.call(...)
        new(...).call
      end

      def initialize(html:)
        @page = Nokogiri::HTML(html)
      end

      def call
        in_stock? ? in_stock_attributes : out_of_stock_attributes
      end

      private

      attr_reader :page

      def in_stock?
        return false if page.at_css('[data-test="out-of-stock-product"]')
        raise Unparsable, "Product page has neither offer nor out-of-stock marker" unless product

        product.dig("offers", "availability") == IN_STOCK
      end

      def in_stock_attributes
        { name: product["name"], price: product.dig("offers", "price").presence&.to_i, condition:, memory: spec("メモリ"),
          storage: spec("容量 (GB)"), cpu: spec("CPU"), stock_status: "in_stock" }
      end

      def out_of_stock_attributes
        { name: product&.[]("name") || page.at_css("h1")&.text&.squish, price: nil, condition:, memory: nil,
          storage: nil, cpu: nil, stock_status: "out_of_stock" }
      end

      def product
        @product ||= page.css('script[type="application/ld+json"]').lazy.filter_map do |script|
          data = JSON.parse(script.text)
          data if data.is_a?(Hash) && data["@type"] == "Product"
        rescue JSON::ParserError
          nil
        end.first
      end

      # 選択中のグレードだけが太字になる
      def condition
        page.css("span.body-1-bold").map { |span| span.text.squish }.find { |text| text.match?(/\A[ABC]グレード\z/) }
      end

      def spec(label)
        label_node = page.css("dt").find { |dt| dt.text.squish == label }
        label_node&.next_element&.text.to_s.squish.presence
      end
    end
  end
end
