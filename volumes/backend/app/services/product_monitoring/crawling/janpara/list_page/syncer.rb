module ProductMonitoring
  module Crawling
    module Janpara
      module ListPage
        class Syncer
          SOLD_OUT_AFTER = 3.hours
          # 次の取得が遅れても、1回一覧に無いだけでは売り切れにしないよう、取得間隔より長く待つ
          SOLD_OUT_INTERVAL_FACTOR = 1.5

          def self.call(...)
            new(...).call
          end

          def initialize(crawl_setting:)
            @crawl_setting = crawl_setting
          end

          def call
            crawled = Crawler.call(crawl_setting:)
            matched = crawled[:listings].select { |listing| CrawlSetting::Matcher.call(crawl_setting:, listing:) }
            ProductMonitoring::CrawlResult.transaction do
              CrawlResultSaver.call(crawl_setting:, platform: SearchUrl::PLATFORM, listings: matched)
              update_sold(crawled[:listings])
              sell_out_missing(crawled)
              CrawlResultCleaner.call(crawl_setting:)
            end
          end

          private

          attr_reader :crawl_setting

          def listings
            crawl_setting.crawl_results.where(platform: SearchUrl::PLATFORM)
          end

          def update_sold(results)
            sold_ids = results.select { |result| result[:sold] == true }.pluck(:external_id)
            available_ids = results.select { |result| result[:sold] == false }.pluck(:external_id)
            if sold_ids.any?
              listings.where(external_id: sold_ids).update_all("sold = TRUE, recency_at = sold_at") # rubocop:disable Rails/SkipsModelValidations
            end
            return if available_ids.empty?

            # 内容が変わらなくても、売り切れまでの時間を最後に一覧で見えた時刻から数えるため、updated_at を進める
            listings.where(external_id: available_ids)
                    .update_all(["sold = FALSE, recency_at = created_at, updated_at = ?", Time.current]) # rubocop:disable Rails/SkipsModelValidations
          end

          # 打ち切りや失敗のある一覧では消えたと判断できないので、クローラーが全URLを最後まで取得できたときだけ反映する
          def sell_out_missing(crawled)
            return unless crawled[:complete]

            returned_ids = crawled[:listings].pluck(:external_id)
            missing = listings.where(updated_at: ..sold_out_after.ago)
            missing = missing.where.not(external_id: returned_ids) if returned_ids.any?
            missing.update_all("sold = TRUE, recency_at = sold_at") # rubocop:disable Rails/SkipsModelValidations
          end

          def sold_out_after
            [SOLD_OUT_AFTER, crawl_setting.crawl_interval_minutes.minutes * SOLD_OUT_INTERVAL_FACTOR].max
          end
        end
      end
    end
  end
end
