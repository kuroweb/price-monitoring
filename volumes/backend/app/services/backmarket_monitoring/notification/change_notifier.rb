module BackmarketMonitoring
  module Notification
    class ChangeNotifier
      # 値が行き来しても同じ内容を何度も送らないよう、この期間に同じ値を保存していれば送らない
      RECENT_WINDOW = 1.day
      REASON_LABELS = { arrived: "入荷", price_dropped: "値下がり" }.freeze

      def self.call(...)
        new(...).call
      end

      def initialize(watch_result:, previous_result:)
        @watch_result = watch_result
        @previous_result = previous_result
      end

      def call
        return if !watch_result.in_stock? || reasons.empty? || seen_recently?

        DiscordWebhook.post(message)
      end

      private

      attr_reader :watch_result, :previous_result

      def reasons
        @reasons ||= [].tap do |reasons|
          reasons << :arrived if previous_result.nil? || !previous_result.in_stock?
          reasons << :price_dropped if previous_result&.in_stock? && watch_result.price < previous_result.price
        end
      end

      def seen_recently?
        watch_result.watch_target.watch_results.where(listing_id: watch_result.listing_id,
                                                      crawled_at: RECENT_WINDOW.ago..)
                    .where.not(id: watch_result.id).any? do |result|
          result.same_values?(watch_result)
        end
      end

      def message
        [
          "【Backmarket差分通知】",
          "検知理由: #{reasons.map { |reason| REASON_LABELS.fetch(reason) }.join(' / ')}",
          "監視対象: #{watch_result.watch_target.name}",
          *listing_lines
        ].join("\n")
      end

      def listing_lines
        [
          "商品名: #{watch_result.name}",
          "構成: #{watch_result.description || '-'}",
          "グレード: #{watch_result.grade || '-'}",
          "価格: #{price_text}",
          "在庫: #{watch_result.stock}",
          "URL: #{watch_result.product_url}"
        ]
      end

      def price_text
        text = "¥#{watch_result.price.to_fs(:delimited)}"
        previous_result&.in_stock? ? "#{text}（前回 ¥#{previous_result.price.to_fs(:delimited)}）" : text
      end
    end
  end
end
