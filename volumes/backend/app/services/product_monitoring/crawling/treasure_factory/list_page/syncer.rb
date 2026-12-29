module ProductMonitoring
  module Crawling
    module TreasureFactory
      module ListPage
        class Syncer
          def self.call(...)
            new(...).call
          end

          def initialize(crawl_setting:)
            @crawl_setting = crawl_setting
          end

          def call
            matched = Crawler.call(crawl_setting:).select { |listing| CrawlSetting::Matcher.call(crawl_setting:, listing:) }
            ProductMonitoring::CrawlResult.transaction do
              CrawlResultSaver.call(crawl_setting:, platform: SearchUrl::PLATFORM, listings: matched)
              CrawlResultCleaner.call(crawl_setting:)
            end
          end

          private

          attr_reader :crawl_setting
        end
      end
    end
  end
end
