module ProductMonitoring
  module Aggregation
    class RecentAverageTransactionPrice
      PERIOD_DAYS = 30

      def self.call(...)
        new(...).call
      end

      def initialize(monitor:)
        @monitor = monitor
      end

      def call
        rows = monitor.daily_market_prices.order(date: :desc).limit(PERIOD_DAYS)
                      .pluck(:average_transaction_price, :transaction_count)
                      .select(&:first)
        count = rows.sum(&:last)
        return if count.zero?

        rows.sum { |price, transaction_count| price * transaction_count }.fdiv(count).round
      end

      private

      attr_reader :monitor
    end
  end
end
