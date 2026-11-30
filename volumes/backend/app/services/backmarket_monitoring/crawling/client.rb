module BackmarketMonitoring
  module Crawling
    # Cloudflare がブラウザ（Camoufox・Chromium）をチャレンジで止めるため、Chrome の TLS を真似る curl_cffi で取得する
    class Client
      class RequestFailed < StandardError; end

      Response = Data.define(:status, :url, :body)

      TOP_URL = "https://www.backmarket.co.jp/ja-jp".freeze
      TIMEOUT_SECONDS = 30
      # トップで受け取った Cookie を付けて商品ページを開くため、1つのセッションで続けて取得する
      SCRIPT = <<~PYTHON.freeze
        import json, os, sys
        from curl_cffi import requests

        proxy = os.environ["PROXY_URL"]
        timeout = int(os.environ["TIMEOUT_SECONDS"])
        session = requests.Session(impersonate="chrome", proxies={"http": proxy, "https": proxy}, timeout=timeout)
        session.get(os.environ["TOP_URL"])
        response = session.get(os.environ["TARGET_URL"], headers={"Referer": os.environ["TOP_URL"]})
        json.dump({"status": response.status_code, "url": response.url, "body": response.text}, sys.stdout)
      PYTHON

      def self.get(...)
        new.get(...)
      end

      # プロキシの認証情報がプロセス一覧に出ないよう、引数でなく環境変数で渡す
      def get(url:, proxy:)
        env = { "PROXY_URL" => proxy_url(proxy), "TOP_URL" => TOP_URL, "TARGET_URL" => url,
                "TIMEOUT_SECONDS" => TIMEOUT_SECONDS.to_s }
        stdout, stderr, status = Open3.capture3(env, ENV.fetch("CURL_CFFI_PYTHON_COMMAND"), "-c", SCRIPT)
        raise RequestFailed, stderr.lines.last.to_s.strip unless status.success?

        payload = JSON.parse(stdout)
        Response.new(status: payload.fetch("status"), url: payload.fetch("url"), body: payload.fetch("body"))
      end

      private

      def proxy_url(proxy)
        "http://#{ERB::Util.url_encode(proxy[:username])}:#{ERB::Util.url_encode(proxy[:password])}@#{proxy[:server]}"
      end
    end
  end
end
