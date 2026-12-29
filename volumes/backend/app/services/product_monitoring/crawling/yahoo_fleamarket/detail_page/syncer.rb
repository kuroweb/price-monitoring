module ProductMonitoring
  module Crawling
    module YahooFleamarket
      module DetailPage
        class Syncer
          def self.call(...)
            new(...).call
          end

          def initialize(external_id:)
            @external_id = external_id
          end

          def call
            platform = ListPage::SearchUrl::PLATFORM
            return unless ProductMonitoring::CrawlResult.exists?(platform:, external_id:)

            CrawlResultDetailSaver.call(platform:, external_id:, detail: Crawler.call(external_id:))
          end

          private

          attr_reader :external_id
        end
      end
    end
  end
end
