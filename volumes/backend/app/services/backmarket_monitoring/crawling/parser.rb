module BackmarketMonitoring
  module Crawling
    class Parser
      class Unparsable < StandardError; end

      def self.call(...)
        new(...).call
      end

      def initialize(json:)
        @json = json
      end

      def call
        result = JSON.parse(json).dig("results", 0) || raise(Unparsable, "Search response has no result")
        hits = result.fetch("hits")
        raise Unparsable, "Search response is truncated" if result["nbHits"].to_i > hits.size

        hits.map { |hit| listing(hit) }
      rescue JSON::ParserError, KeyError => e
        raise Unparsable, e.message
      end

      private

      attr_reader :json

      def listing(hit)
        {
          listing_id: Integer(hit.fetch("listingID")),
          name: hit.fetch("title_model"),
          description: description(hit),
          grade: hit["backbox_grade_label"],
          price: Float(hit.fetch("price")).round,
          stock: Integer(hit.fetch("stockRaw")),
          product_url: product_url(hit)
        }
      rescue ArgumentError, TypeError => e
        raise Unparsable, "#{e.class}: #{e.message}"
      end

      def description(hit)
        Array(hit["sub_title_elements"]).join(" • ").presence
      end

      def product_url(hit)
        hit.dig("link_grade_v2", "href") || raise(KeyError, "link_grade_v2")
      end
    end
  end
end
