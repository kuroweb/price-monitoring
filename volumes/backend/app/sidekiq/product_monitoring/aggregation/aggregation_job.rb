module ProductMonitoring
  module Aggregation
    class AggregationJob
      include Sidekiq::Job

      sidekiq_options queue: :product_monitoring_aggregation_job, retry: 2

      def perform(monitor_id)
        monitor = ProductMonitoring::Monitor.find_by(id: monitor_id)
        return unless monitor

        AggregateDailyMarketPrices.call(monitor:)
      end
    end
  end
end
