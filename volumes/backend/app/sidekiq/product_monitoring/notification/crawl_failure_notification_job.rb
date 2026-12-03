module ProductMonitoring
  module Notification
    class CrawlFailureNotificationJob
      include Sidekiq::Job

      sidekiq_options queue: :product_monitoring_crawl_failure_notification_job, retry: 0, lock: :until_executed

      def perform
        CrawlFailureNotifier.call
      end
    end
  end
end
