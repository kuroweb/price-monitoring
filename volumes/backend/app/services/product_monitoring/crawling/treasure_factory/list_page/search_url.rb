module ProductMonitoring
  module Crawling
    module TreasureFactory
      module ListPage
        module SearchUrl
          HOST = "ec.treasure-f.com".freeze
          PATH = %r{\A/search/?\z}
          PLATFORM = "treasure_factory".freeze

          def self.build(keyword)
            ["https://#{HOST}/search?#{URI.encode_www_form(word: keyword)}"]
          end

          def self.validate(uri)
            raise ArgumentError, "トレファクの検索結果URLには、検索条件（? より後）を含めてください" if uri.query.to_s.empty?
          end
        end
      end
    end
  end
end
