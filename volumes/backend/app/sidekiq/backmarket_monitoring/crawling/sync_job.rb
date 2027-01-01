module BackmarketMonitoring
  module Crawling
    class SyncJob
      include Sidekiq::Job

      sidekiq_options queue: :backmarket_monitoring_sync_job, retry: 3, lock: :until_executed

      JOB_TIMEOUT = 30.minutes

      # チャレンジは再試行しても通らないため、すぐに dead に入れる。ほかの失敗は nil を返し、既定どおり再試行させる
      sidekiq_retry_in { |_count, exception| :kill if exception.is_a?(Client::Challenged) }

      def perform(watch_target_id)
        watch_target = BackmarketMonitoring::WatchTarget.find_by(id: watch_target_id)
        return unless watch_target

        Timeout.timeout(JOB_TIMEOUT) { Syncer.call(watch_target:) }
      end
    end
  end
end
