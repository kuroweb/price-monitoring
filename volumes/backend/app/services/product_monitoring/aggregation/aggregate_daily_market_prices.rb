module ProductMonitoring
  module Aggregation
    class AggregateDailyMarketPrices
      PERIOD_DAYS = 365

      def self.call(...)
        new(...).call
      end

      def initialize(monitor:, end_date: Time.zone.today, start_date: end_date.to_date - (PERIOD_DAYS - 1))
        @monitor = monitor
        @start_date = start_date.to_date
        @end_date = end_date.to_date
      end

      def call
        monitor.with_lock do
          rows = (start_date..end_date).map { |date| row(date, transactions_by_date.fetch(date, []).map(&:price).sort) }
          # 日次相場は検証の対象になる入力ではないので、モデルの検証は通さない
          ProductMonitoring::DailyMarketPrice.upsert_all(rows, record_timestamps: true) # rubocop:disable Rails/SkipsModelValidations
        end
      end

      private

      def row(date, sorted_prices)
        {
          monitor_id: monitor.id,
          date:,
          average_transaction_price: sorted_prices.empty? ? nil : (sorted_prices.sum.to_f / sorted_prices.size).round,
          median_transaction_price: median(sorted_prices),
          lowest_transaction_price: sorted_prices.first,
          highest_transaction_price: sorted_prices.last,
          transaction_count: sorted_prices.size
        }
      end

      def median(sorted_prices)
        return if sorted_prices.empty?

        middle = sorted_prices.size / 2
        return sorted_prices[middle] if sorted_prices.size.odd?

        (sorted_prices[middle - 1] + sorted_prices[middle]).fdiv(2).round
      end

      attr_reader :monitor, :start_date, :end_date

      def transactions_by_date
        @transactions_by_date ||=
          Transactions
          .call(monitor:, start_date:, end_date:)
          .group_by { |result| result.sold_at.in_time_zone.to_date }
      end
    end
  end
end
