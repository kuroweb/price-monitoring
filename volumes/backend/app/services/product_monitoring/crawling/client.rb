# 接続の例外 Playwright::WebSocketClient::TransportError を参照するため、gem が初回接続時に読み込むファイルを先に読む
require "playwright/web_socket_client"

module ProductMonitoring
  module Crawling
    class Client
      USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_14_1) " \
                   "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/73.0.3683.75 Safari/537.36".freeze
      # ブラウザサーバーの再起動・クラッシュで接続が切れたときと、プロキシの通信が失敗したときの例外。
      # タイムアウトはサイト側の描画待ちでも起き、取り直すと1回30秒ずつ長引くので含めない
      INTERRUPTED_ERRORS = [IOError, Playwright::Error, Playwright::WebSocketClient::TransportError].freeze
      INTERRUPTED_MESSAGES = ["closed stream", "Target page, context or browser has been closed", "Target crashed",
                              "net::ERR_", "Connection refused"].freeze
      EXECUTE_TRIES = 4
      # ブラウザサーバーのコンテナは再起動から接続を受け付けるまで数秒かかるので、待ちを1・2・4秒と延ばす
      RETRY_SLEEP = ->(retries) { 2**retries }

      # 一時的な失敗なら、別のプロキシと新しいブラウザ接続でブロックを始めからやり直す
      def self.execute(**, &)
        Retryable.retryable(tries: EXECUTE_TRIES, on: INTERRUPTED_ERRORS, matching: INTERRUPTED_MESSAGES,
                            sleep: RETRY_SLEEP, log_method: method(:log_retry)) do
          new(**).execute(&)
        end
      end

      # 取り直した回数と原因をログで数えられるようにする。メッセージの URL には検索ワードが入るので出さない
      def self.log_retry(retries, exception)
        reason = exception.message.lines.first.to_s.split(" at ", 2).first.strip
        Rails.logger.warn("Crawl retried: try=#{retries + 1} #{exception.class}: #{reason}")
      end
      private_class_method :log_retry

      def initialize(block_scripts: false, user_agent: USER_AGENT, allow_script_host: nil, allow_style_host: nil,
                     allow_images: false)
        @user_agent = user_agent
        @allow_script_host = allow_script_host
        @allow_style_host = allow_style_host
        @blocked_types = block_scripts ? %w[image font script] : %w[image font]
        @blocked_types -= %w[image] if allow_images
      end

      def execute
        proxy = Proxy.call
        Playwright.connect_to_browser_server(ENV.fetch("PLAYWRIGHT_URL"), browser_type: "chromium") do |browser|
          page = browser.new_context(userAgent: user_agent, proxy:).new_page
          page.route("**/*", ->(route, request) { blocked?(request) ? route.abort : route.fallback })
          yield page
        end
      end

      private

      attr_reader :user_agent, :allow_script_host, :allow_style_host, :blocked_types

      def blocked?(request)
        return true if blocked_types.include?(request.resource_type)

        RequestBlocklist.blocked?(request.url) && !allowed?(request)
      end

      def allowed?(request)
        allowed_host?(request, "script", allow_script_host) || allowed_host?(request, "stylesheet", allow_style_host)
      end

      def allowed_host?(request, resource_type, host)
        host.present? && request.resource_type == resource_type && URI.parse(request.url).host == host
      end
    end
  end
end
