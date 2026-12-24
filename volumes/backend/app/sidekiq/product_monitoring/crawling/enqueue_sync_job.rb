module ProductMonitoring
  module Crawling
    class EnqueueSyncJob
      include Sidekiq::Job

      sidekiq_options queue: :product_monitoring_enqueue_sync_job, retry: 0

      # cron の起動の揺れを吸収する。取得間隔の刻み（10分）より短くする
      INTERVAL_TOLERANCE = 5.minutes

      # scheduled_at は sidekiq-cron の date_as_argument が渡す積んだ時刻。キューで待っても間隔がずれないよう、実行時刻でなくこれで判定する
      def perform(scheduled_at = nil)
        now = scheduled_at ? Time.zone.at(scheduled_at) : Time.current
        ProductMonitoring::CrawlSetting.where(enabled: true).find_each do |crawl_setting|
          next unless due?(crawl_setting, now)

          # 前回のジョブが残っていて積まれなかったサイトがある回は時刻を進めず、次の起動でまた選ぶ
          next unless enqueue(crawl_setting).all?

          # 10分ごとに書くので、収集設定の更新日時は進めない
          crawl_setting.update_column(:crawl_enqueued_at, now) # rubocop:disable Rails/SkipsModelValidations
        rescue ArgumentError => e
          # 保存後に URL の条件を厳しくした設定があっても、ほかの設定の取得は止めない
          Rails.logger.error("Product crawl setting #{crawl_setting.id} has an invalid URL: #{e.message}")
        end
      end

      private

      def enqueue(crawl_setting)
        platforms = UrlRouter.call(crawl_setting:).keys
        CrawlStatus::Recorder.prepare(crawl_setting:, platforms:)
        platforms.map { |platform| platform::ListPage::SyncJob.perform_async(crawl_setting.id) }
      end

      def due?(crawl_setting, now)
        crawl_setting.crawl_enqueued_at.nil? ||
          crawl_setting.crawl_enqueued_at <= now - crawl_setting.crawl_interval_minutes.minutes + INTERVAL_TOLERANCE
      end
    end
  end
end
