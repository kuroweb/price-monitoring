module BackmarketMonitoring
  module Crawling
    class EnqueueSyncJob
      include Sidekiq::Job

      sidekiq_options queue: :backmarket_monitoring_enqueue_sync_job, retry: 0

      def perform
        SyncJob.perform_bulk(BackmarketMonitoring::WatchTarget.where(enabled: true).pluck(:id).zip)
      end
    end
  end
end
