module BackmarketMonitoring
  module Crawling
    class Crawler
      class Blocked < StandardError; end

      HOST = "www.backmarket.co.jp".freeze
      CHALLENGE_PATH = "/testchallengepage".freeze
      # プロキシの約6割が Cloudflare に 403 で止められるため、失敗の確率が 1% を下回る回数まで替えて試す
      FETCH_TRIES = 10

      def self.call(...)
        new(...).call
      end

      def initialize(url:)
        @url = url
      end

      def call
        raise ArgumentError, "URL is not a Backmarket page" unless backmarket_url?(url)

        Parser.call(html: fetch_html)
      end

      private

      attr_reader :url

      def fetch_html
        Retryable.retryable(tries: FETCH_TRIES, on: [Blocked, Client::RequestFailed]) do
          response = Client.get(url:, proxy: Proxy.call)
          raise Blocked, "Backmarket returned #{response.status}" unless fetched?(response)

          response.body
        end
      end

      def fetched?(response)
        response.status.between?(200, 299) && backmarket_url?(response.url) &&
          !URI.parse(response.url).path.start_with?(CHALLENGE_PATH)
      end

      def backmarket_url?(value)
        uri = URI.parse(value)
        uri.is_a?(URI::HTTPS) && uri.host == HOST && uri.userinfo.nil?
      rescue URI::InvalidURIError
        false
      end
    end
  end
end
