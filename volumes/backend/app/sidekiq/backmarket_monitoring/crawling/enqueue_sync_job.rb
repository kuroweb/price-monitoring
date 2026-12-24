module BackmarketMonitoring
  module Crawling
    class EnqueueSyncJob
      include Sidekiq::Job

      sidekiq_options queue: :backmarket_monitoring_enqueue_sync_job, retry: 0

      # cron の起動の揺れを吸収する。取得間隔の刻み（10分）より短くする
      INTERVAL_TOLERANCE = 5.minutes

      # scheduled_at は sidekiq-cron の date_as_argument が渡す積んだ時刻。キューで待っても間隔がずれないよう、実行時刻でなくこれで判定する
      def perform(scheduled_at = nil)
        now = scheduled_at ? Time.zone.at(scheduled_at) : Time.current
        BackmarketMonitoring::WatchTarget.where(enabled: true).find_each do |watch_target|
          next unless due?(watch_target, now)

          # 前回のジョブが残っていて積まれなかった（nil が返る）回は時刻を進めず、次の起動でまた選ぶ
          next unless SyncJob.perform_async(watch_target.id)

          # 10分ごとに書くので、収集設定の更新日時は進めない
          watch_target.update_column(:crawl_enqueued_at, now) # rubocop:disable Rails/SkipsModelValidations
        end
      end

      private

      def due?(watch_target, now)
        watch_target.crawl_enqueued_at.nil? ||
          watch_target.crawl_enqueued_at <= now - watch_target.crawl_interval_minutes.minutes + INTERVAL_TOLERANCE
      end
    end
  end
end
