module ProductMonitoring
  class CrawlStatus
    # 一覧ジョブの取得の成否を、収集設定とサイトの組の行に記録する。行は一覧ジョブを積むときに作り、ここでは更新だけする
    class Recorder
      ERROR_MAX_LENGTH = 255
      URL = %r{[a-z][a-z0-9+.-]*://[^\s"'<>]+}i
      # プロキシの認証情報・接続先とメールアドレスを残さない
      USERINFO = /\S*@\S*/
      HOST_PORT = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)+:\d+\b/i
      IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/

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
          not_failed_since(crawl_setting, platform, started_at)
            .update_all(last_succeeded_at: Time.current, updated_at: Time.current) # rubocop:disable Rails/SkipsModelValidations
          result
        rescue StandardError => e
          # 検索URLの失敗を記録済みなら、その原因を全URL失敗の例外で上書きしない
          record_failure(not_failed_since(crawl_setting, platform, started_at), crawl_setting, e)
          raise
        end

        def failed(crawl_setting:, platform:, error:)
          record_failure(CrawlStatus.where(crawl_setting_id: crawl_setting.id, platform:), crawl_setting, error)
        end

        # 検索ワードは URL の外（ページの文言やセレクター）に入ることもあるので、語として伏せる
        def summary(error, search_keyword: nil)
          message = "#{error.class}: #{error.message}"
          message = message.gsub(/#{Regexp.escape(search_keyword)}/i, "[FILTERED]") if search_keyword.present?
          message.gsub(URL) { |url| site_origin(url) || "[FILTERED]" }
                 .gsub(USERINFO, "[FILTERED]").gsub(HOST_PORT, "[FILTERED]").gsub(IPV4, "[FILTERED]")
                 .squish.truncate(ERROR_MAX_LENGTH)
        end

        private

        def names(platforms)
          platforms.map { |platform| platform::ListPage::SearchUrl::PLATFORM }
        end

        def not_failed_since(crawl_setting, platform, time)
          CrawlStatus.where(crawl_setting_id: crawl_setting.id, platform:)
                     .where("last_failed_at IS NULL OR last_failed_at < ?", time)
        end

        def record_failure(statuses, crawl_setting, error)
          now = Time.current
          last_error = summary(error, search_keyword: crawl_setting.search_keyword)
          statuses.update_all(last_failed_at: now, last_error:, updated_at: now) # rubocop:disable Rails/SkipsModelValidations
        end

        # 取得先のサイトのホストだけ残し、パスとクエリの検索条件は残さない
        def site_origin(url)
          host = URI.parse(url).host&.downcase
          "https://#{host}" if site_hosts.include?(host)
        rescue URI::InvalidURIError
          nil
        end

        def site_hosts
          Crawling::UrlRouter::PLATFORMS.map { |platform| platform::ListPage::SearchUrl::HOST }
        end
      end
    end
  end
end
