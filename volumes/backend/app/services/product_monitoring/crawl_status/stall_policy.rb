module ProductMonitoring
  class CrawlStatus
    # 画面の強調と Discord 通知で、取得が止まっているとみなす条件を共有する
    class StallPolicy
      INTERVAL_MULTIPLIER = 3
      # 取得間隔の短い設定で、一時的な失敗のたびに通知しないための下限
      MIN_THRESHOLD = 1.hour

      def self.threshold(crawl_setting)
        [crawl_setting.crawl_interval_minutes.minutes * INTERVAL_MULTIPLIER, MIN_THRESHOLD].max
      end

      def self.failing?(crawl_status)
        crawl_status.last_failed_at.present? &&
          (crawl_status.last_succeeded_at.nil? || crawl_status.last_failed_at > crawl_status.last_succeeded_at)
      end

      # 一度も成功していなければ、行を作った（初めて一覧ジョブを積んだ）時刻から数える。
      # 無効にしていた設定を有効に戻した直後に古い失敗で通知しないよう、収集設定を保存した後の失敗だけを見て、保存した時刻からも数え直す
      def self.stalled?(crawl_status, now: Time.current)
        crawl_setting = crawl_status.crawl_setting
        since = [crawl_status.last_succeeded_at || crawl_status.created_at, crawl_setting.updated_at].max
        crawl_setting.enabled? && failing?(crawl_status) && crawl_status.last_failed_at > crawl_setting.updated_at &&
          since <= now - threshold(crawl_setting)
      end
    end
  end
end
