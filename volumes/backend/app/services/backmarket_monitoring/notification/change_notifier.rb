module BackmarketMonitoring
  module Notification
    class ChangeNotifier
      # 値が行き来しても同じ内容を何度も送らないよう、この期間に同じ値を保存していれば送らない
      RECENT_WINDOW = 1.day
      REASON_LABELS = { price_dropped: "値下がり", restocked: "在庫復活" }.freeze

      def self.call(...)
        new(...).call
      end

      def initialize(watch_result:, previous_result:)
        @watch_result = watch_result
        @previous_result = previous_result
      end

      def call
        return if previous_result.nil? || reasons.empty? || seen_recently?

        DiscordWebhook.post(message)
      end

      private

      attr_reader :watch_result, :previous_result

      def reasons
        @reasons ||= [].tap do |reasons|
          reasons << :price_dropped if price_dropped?
          reasons << :restocked if restocked?
        end
      end

      def price_dropped?
        previous_result.price.present? && watch_result.price.present? && watch_result.price < previous_result.price
      end

      def restocked?
        previous_result.stock_status == "out_of_stock" && watch_result.stock_status == "in_stock"
      end

      def seen_recently?
        watch_result.watch_target.watch_results.where(crawled_at: RECENT_WINDOW.ago..).where.not(id: watch_result.id)
                    .any? { |result| result.same_values?(watch_result) }
      end

      def message
        [
          "【Backmarket差分通知】",
          "検知時刻: #{watch_result.crawled_at.iso8601}",
          "件数: 1",
          "検知理由: #{reasons.map { |reason| REASON_LABELS.fetch(reason) }.join(' / ')}",
          "商品名: #{watch_result.name}",
          "価格: #{price_text}",
          "在庫状態: #{watch_result.stock_status}",
          "URL: #{watch_result.watch_target.url}"
        ].join("\n")
      end

      def price_text
        watch_result.price ? "¥#{watch_result.price}" : "-"
      end
    end
  end
end
