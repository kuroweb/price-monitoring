module ProductMonitoring
  module Crawling
    module YahooAuction
      module ListPage
        module SearchUrl
          HOST = "auctions.yahoo.co.jp".freeze
          PATH = %r{\A/(?:search/search|closedsearch/closedsearch)\z}
          PLATFORM = "yahoo_auction".freeze

          def self.build(keyword)
            query = URI.encode_www_form(p: keyword)
            ["https://#{HOST}/search/search?#{query}", "https://#{HOST}/closedsearch/closedsearch?#{query}"]
          end

          def self.validate(uri)
            raise ArgumentError, "ヤフオクの検索結果URLには、検索条件（? より後）を含めてください" if uri.query.to_s.empty?
          end
        end
      end
    end
  end
end
