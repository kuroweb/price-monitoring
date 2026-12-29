module ProductMonitoring
  module Crawling
    module YahooFleamarket
      module ListPage
        # 一覧の出品を保存し、一覧で分からない販売状態を詳細ページで確かめるジョブを積む
        class Syncer
          MAX_DETAIL_JOBS = 50
          DETAIL_RECHECK_INTERVAL = 3.hours

          def self.call(...)
            new(...).call
          end

          def initialize(crawl_setting:)
            @crawl_setting = crawl_setting
          end

          def call
            crawled = Crawler.call(crawl_setting:)
            matched = crawled[:listings].select { |listing| CrawlSetting::Matcher.call(crawl_setting:, listing:) }
            log_seller_coverage(matched)
            # 保存すると販売状態が変わるので、一覧で初めて売り切れになった出品を先に求める
            newly_sold_ids = newly_sold_ids(matched)
            ProductMonitoring::CrawlResult.transaction do
              CrawlResultSaver.call(crawl_setting:, platform: SearchUrl::PLATFORM, listings: matched)
              CrawlResultCleaner.call(crawl_setting:)
            end
            enqueue_details(crawled, newly_sold_ids)
          end

          private

          attr_reader :crawl_setting

          # サイトの構造が変わって出品者IDを読めなくなったことに気付くため
          def log_seller_coverage(matched)
            Rails.logger.info("Product crawl seller ids: setting_id=#{crawl_setting.id} " \
                              "platform=#{SearchUrl::PLATFORM} listings=#{matched.size} " \
                              "identified=#{matched.count { |listing| listing[:seller_id] }}")
          end

          def listings
            crawl_setting.crawl_results.where(platform: SearchUrl::PLATFORM)
          end

          def newly_sold_ids(results)
            sold_ids = results.select { |result| result[:sold] && !result[:price].nil? }.pluck(:external_id)
            sold_ids - listings.where(external_id: sold_ids, sold: true).pluck(:external_id)
          end

          def enqueue_details(crawled, newly_sold_ids)
            candidates = detail_candidates(crawled, newly_sold_ids)
            selected = candidates.first(MAX_DETAIL_JOBS)
            Rails.logger.info("Product crawl detail candidates: setting_id=#{crawl_setting.id} " \
                              "platform=#{SearchUrl::PLATFORM} candidates=#{candidates.size} enqueued=#{selected.size}")
            selected.each { |external_id| DetailPage::SyncJob.perform_async(external_id) }
          end

          # 売れた日が不明な出品は常に確かめる。一覧から消えた出品は、取得した一覧を欠けなく読めたときだけ確かめる
          def detail_candidates(crawled, newly_sold_ids)
            undated = listings.where(sold: true, sold_at: nil)
            targets = undated.merge(due).or(undated.where(external_id: newly_sold_ids))
            targets = missing(crawled[:listings].pluck(:external_id)).or(targets) if crawled[:complete]
            ids = targets.order(:updated_at).pluck(:external_id)
            (ids & newly_sold_ids) + (ids - newly_sold_ids)
          end

          def due
            listings.where(updated_at: ...DETAIL_RECHECK_INTERVAL.ago)
          end

          # 一覧から消えた、販売中または販売状態が不明の出品
          def missing(seen_ids)
            due.where.not(sold: true).or(due.where(sold: nil)).where.not(external_id: seen_ids)
          end
        end
      end
    end
  end
end
