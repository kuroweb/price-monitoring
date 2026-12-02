module ProductMonitoring
  module Notification
    class LowestPriceNotifier
      # 列を足さずに前回の最安値を last_lowest_signature に持つ。price: で始まらない以前の形式の値は基準なしとして読む
      PRICE_PREFIX = "price:".freeze

      def self.call(monitor:)
        new(monitor:).call
      end

      def initialize(monitor:)
        @monitor = monitor
      end

      def call
        # 比較から送信・基準更新まで直列化し、同じ変化の重複通知や条件変更との競合を防ぐ
        monitor.with_lock do
          return unless monitor.enabled?

          evaluate
        end
      end

      private

      attr_reader :monitor

      def evaluate
        results = Search::LowestCrawlResults.call(monitor: monitor)
        # 出品が一度なくなっても前回の最安値と比べるため、基準を残す
        return if results.empty?

        price = results.first.price
        baseline = "#{PRICE_PREFIX}#{price}"
        return if monitor.last_lowest_signature == baseline
        return if cheaper_than_previous?(price) && DiscordWebhook.configured? && !DiscordWebhook.post(content(results))

        monitor.update!(last_lowest_signature: baseline)
      end

      def cheaper_than_previous?(price)
        previous = previous_price
        previous.present? && price < previous
      end

      def previous_price
        value = monitor.last_lowest_signature
        return unless value&.start_with?(PRICE_PREFIX)

        Integer(value.delete_prefix(PRICE_PREFIX), exception: false)
      end

      def content(results)
        lines = results.first(5).map { |result| "#{result.name}: #{result.price}円\n#{result.product_url}" }
        (["【商品モニタリング】#{monitor.name}"] + lines).join("\n")
      end
    end
  end
end
