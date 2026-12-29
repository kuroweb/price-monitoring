module ProductMonitoring
  module Crawling
    module YahooAuction
      module ListPage
        # 一覧の出品を保存する
        class Syncer
          def self.call(...)
            new(...).call
          end

          def initialize(crawl_setting:)
            @crawl_setting = crawl_setting
          end

          def call
            matched = Crawler.call(crawl_setting:).select { |listing| CrawlSetting::Matcher.call(crawl_setting:, listing:) }
            log_seller_coverage(matched)
            ProductMonitoring::CrawlResult.transaction do
              CrawlResultSaver.call(crawl_setting:, platform: SearchUrl::PLATFORM, listings: matched)
              close_ended
              CrawlResultCleaner.call(crawl_setting:)
            end
          end

          private

          attr_reader :crawl_setting

          # サイトの構造が変わって出品者IDを読めなくなったことに気付くため
          def log_seller_coverage(matched)
            Rails.logger.info("Product crawl seller ids: setting_id=#{crawl_setting.id} " \
                              "platform=#{SearchUrl::PLATFORM} listings=#{matched.size} " \
                              "identified=#{matched.count { |listing| listing[:seller_id] }}")
          end

          # 流札・取り消し・保存条件の価格を超えた落札は落札相場から保存されないので、終了日時で販売中から外す
          def close_ended
            crawl_setting.crawl_results.where(platform: SearchUrl::PLATFORM, sold: false, ends_at: ...Time.current)
                         .update_all(sold: nil) # rubocop:disable Rails/SkipsModelValidations
          end
        end
      end
    end
  end
end
