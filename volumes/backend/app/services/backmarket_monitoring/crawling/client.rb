module BackmarketMonitoring
  module Crawling
    # Cloudflare がブラウザ（Camoufox・Chromium）をチャレンジで止めるため、ブラウザの TLS を真似る curl_cffi で取得する
    class Client
      class RequestFailed < StandardError; end
      class Blocked < StandardError; end
      class Challenged < StandardError; end

      Response = Data.define(:status, :url, :body, :cf_mitigated)

      HOSTS = %w[www.backmarket.co.jp search.backmarket.co.jp].freeze
      CHALLENGE_PATH = "/testchallengepage".freeze
      # 検索 API は Chrome を真似た通信をチャレンジで止めるため、Chrome は使わない
      IMPERSONATED_BROWSERS = %w[safari firefox].freeze
      # Cloudflare の 403 は返るまで十数秒かかることが多く、成功は1秒前後で返るため、早めに打ち切って別のプロキシで取り直す
      TIMEOUT_SECONDS = 5
      # プロキシの6〜7割が止められるため、失敗の確率が数%を下回る回数まで替えて試す
      FETCH_TRIES = 10
      SCRIPT = <<~PYTHON.freeze
        import json, os, sys
        from curl_cffi import requests

        proxy = os.environ["PROXY_URL"]
        session = requests.Session(impersonate=os.environ["IMPERSONATE"], proxies={"http": proxy, "https": proxy},
                                   timeout=int(os.environ["TIMEOUT_SECONDS"]))
        response = session.request(os.environ["METHOD"], os.environ["TARGET_URL"],
                                   headers=json.loads(os.environ["HEADERS"]), data=os.environ.get("BODY") or None)
        json.dump({"status": response.status_code, "url": response.url, "body": response.text,
                   "cf_mitigated": response.headers.get("cf-mitigated")}, sys.stdout)
      PYTHON

      def self.fetch(url:, method: "GET", headers: {}, body: nil)
        raise ArgumentError, "URL is not a Backmarket page" unless backmarket_url?(url)

        browsers = IMPERSONATED_BROWSERS.dup
        Retryable.retryable(tries: FETCH_TRIES, on: [Blocked, RequestFailed]) do
          browser = browsers.sample
          response = new(browser:).request(url:, method:, headers:, body:, proxy: Proxy.call)
          if challenged?(response)
            # チャレンジは真似るブラウザごとに返るため、残りのブラウザで取り直し、尽きたら取り直しの対象にしない例外で終える
            browsers.delete(browser)
            raise browsers.empty? ? Challenged : Blocked,
                  "Cloudflare challenge from #{url} (#{response.status}, #{browser})"
          end
          raise Blocked, "Backmarket returned #{response.status}" unless fetched?(response)

          response
        end
      end

      def self.challenged?(response)
        response.cf_mitigated == "challenge"
      end

      def self.fetched?(response)
        response.status.between?(200, 299) && backmarket_url?(response.url) &&
          !URI.parse(response.url).path.start_with?(CHALLENGE_PATH)
      end

      def self.backmarket_url?(value)
        uri = URI.parse(value)
        uri.is_a?(URI::HTTPS) && HOSTS.include?(uri.host) && uri.userinfo.nil?
      rescue URI::InvalidURIError
        false
      end
      private_class_method :challenged?, :fetched?, :backmarket_url?

      def initialize(browser:)
        @browser = browser
      end

      # プロキシの認証情報がプロセス一覧に出ないよう、引数でなく環境変数で渡す
      def request(url:, method:, headers:, body:, proxy:)
        env = { "PROXY_URL" => proxy_url(proxy), "TARGET_URL" => url, "METHOD" => method,
                "HEADERS" => headers.to_json, "BODY" => body.to_s, "TIMEOUT_SECONDS" => TIMEOUT_SECONDS.to_s,
                "IMPERSONATE" => browser }
        run(env)
      end

      private

      attr_reader :browser

      def run(env)
        stdout, stderr, status = Open3.capture3(env, ENV.fetch("CURL_CFFI_PYTHON_COMMAND"), "-c", SCRIPT)
        raise RequestFailed, stderr.lines.last.to_s.strip unless status.success?

        payload = JSON.parse(stdout)
        Response.new(status: payload.fetch("status"), url: payload.fetch("url"), body: payload.fetch("body"),
                     cf_mitigated: payload.fetch("cf_mitigated"))
      end

      def proxy_url(proxy)
        "http://#{ERB::Util.url_encode(proxy[:username])}:#{ERB::Util.url_encode(proxy[:password])}@#{proxy[:server]}"
      end
    end
  end
end
