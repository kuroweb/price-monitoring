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
          rows = (start_date..end_date).map { |date| row(date, purchases_by_date.fetch(date, []).map(&:price)) }
          # 日次相場は検証の対象になる入力ではないので、モデルの検証は通さない
          ProductMonitoring::DailyMarketPrice.upsert_all(rows, record_timestamps: true) # rubocop:disable Rails/SkipsModelValidations
        end
      end

      private

      def row(date, prices)
        {
          monitor_id: monitor.id,
          date:,
          average_transaction_price: prices.empty? ? nil : (prices.sum.to_f / prices.size).round,
          transaction_count: prices.size
        }
      end

      attr_reader :monitor, :start_date, :end_date

      def purchases_by_date
        @purchases_by_date ||=
          Transactions
          .call(monitor:, start_date:, end_date:)
          .group_by { |result| result.sold_at.in_time_zone.to_date }
      end
    end
  end
end
