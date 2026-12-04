module ProductMonitoring
  class CrawlStatus
    # 一覧ジョブの取得の成否を、収集設定とサイトの組の行に記録する。行は一覧ジョブを積むときに作り、ここでは更新だけする。
    # 失敗の原因はログ（Crawl failed for）で追うので、時刻だけを残す
    class Recorder
      class << self
        # platforms は UrlRouter が返すサイトのモジュール
        def prepare(crawl_setting:, platforms:)
          now = Time.current
          rows = names(platforms).map do |platform|
            { crawl_setting_id: crawl_setting.id, platform:, created_at: now, updated_at: now }
          end
          CrawlStatus.insert_all(rows) if rows.any? # rubocop:disable Rails/SkipsModelValidations
        end

        # 設定から外したサイトの記録が、取得されないまま失敗中に見えないよう消す
        def prune(crawl_setting:, platforms:)
          crawl_setting.crawl_statuses.where.not(platform: names(platforms)).delete_all
        end

        # ジョブの間にどの検索URLも失敗しなかったときだけ成功とする
        def track(crawl_setting:, platform:)
          started_at = Time.current
          result = yield
          statuses(crawl_setting, platform).where("last_failed_at IS NULL OR last_failed_at < ?", started_at)
                                           .update_all(last_succeeded_at: Time.current, updated_at: Time.current) # rubocop:disable Rails/SkipsModelValidations
          result
        rescue StandardError
          failed(crawl_setting:, platform:)
          raise
        end

        def failed(crawl_setting:, platform:)
          now = Time.current
          statuses(crawl_setting, platform).update_all(last_failed_at: now, updated_at: now) # rubocop:disable Rails/SkipsModelValidations
        end

        private

        def names(platforms)
          platforms.map { |platform| platform::ListPage::SearchUrl::PLATFORM }
        end

        def statuses(crawl_setting, platform)
          CrawlStatus.where(crawl_setting_id: crawl_setting.id, platform:)
        end
      end
    end
  end
end
