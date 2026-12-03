module ProductMonitoring
  module Notification
    # 取得が止まった収集設定のサイトを、止まったときと復旧したときに1回ずつ Discord に送る
    class CrawlFailureNotifier
      PLATFORM_NAMES = {
        "mercari" => "メルカリ", "yahoo_fleamarket" => "Yahoo!フリマ", "yahoo_auction" => "ヤフオク",
        "iosys" => "イオシス", "janpara" => "じゃんぱら", "treasure_factory" => "トレファク"
      }.freeze

      def self.call(...)
        new(...).call
      end

      def initialize(now: Time.current)
        @now = now
      end

      def call
        return unless DiscordWebhook.configured?

        statuses = ProductMonitoring::CrawlStatus.joins(:crawl_setting).includes(:crawl_setting)
                                                 .where(crawl_setting: { enabled: true })
        statuses.find_each { |status| evaluate(status) }
      end

      private

      attr_reader :now

      # 送信に失敗したら記録を変えず、次の評価で送り直す
      def evaluate(status)
        if status.failure_notified_at.nil? && CrawlStatus::StallPolicy.stalled?(status, now:)
          status.update!(failure_notified_at: now) if DiscordWebhook.post(stalled_content(status))
        elsif status.failure_notified_at && !CrawlStatus::StallPolicy.failing?(status)
          status.update!(failure_notified_at: nil) if DiscordWebhook.post(recovered_content(status))
        end
      end

      def stalled_content(status)
        [
          "【商品モニタリング】取得に失敗し続けています: #{title(status)}",
          "最終成功: #{format_time(status.last_succeeded_at)}",
          "直近のエラー: #{format_time(status.last_failed_at)} #{status.last_error}"
        ].join("\n")
      end

      def recovered_content(status)
        "【商品モニタリング】取得が復旧しました: #{title(status)}\n最終成功: #{format_time(status.last_succeeded_at)}"
      end

      def title(status)
        "#{status.crawl_setting.name}（#{PLATFORM_NAMES.fetch(status.platform, status.platform)}）"
      end

      def format_time(time)
        time ? time.in_time_zone.strftime("%Y-%m-%d %H:%M") : "なし"
      end
    end
  end
end
