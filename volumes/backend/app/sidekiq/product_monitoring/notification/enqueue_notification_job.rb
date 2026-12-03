module ProductMonitoring
  module Notification
    class EnqueueNotificationJob
      include Sidekiq::Job

      sidekiq_options queue: :product_monitoring_enqueue_notification_job, retry: 0, lock: :until_executed

      def perform
        # 最安値の値下がりを記録するため、通知が無効なモニターも評価する
        ProductMonitoring::Monitor.in_batches do |settings|
          NotificationJob.perform_bulk(settings.pluck(:id).zip)
        end
      end
    end
  end
end
