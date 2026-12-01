module BackmarketMonitoring
  module Crawling
    # 出品者ページの一覧と同じく、Backmarket の検索 API（Algolia 互換）に出品者とモデルで問い合わせる
    class Crawler
      SEARCH_URL = "https://search.backmarket.co.jp/1/indexes/*/queries".freeze
      INDEX_NAME = "prod_index_backbox_ja-jp".freeze
      # 本物のキーは Backmarket 側で付くため、ブラウザと同じダミーの値を送る
      HEADERS = {
        "x-algolia-application-id" => "dummy_app_id",
        "x-algolia-api-key" => "dummy_key",
        "BM-Search-Domain" => "search",
        "Origin" => "https://www.backmarket.co.jp",
        "Referer" => "https://www.backmarket.co.jp/"
      }.freeze
      HITS_PER_PAGE = 1000

      def self.call(...)
        new(...).call
      end

      def initialize(merchant_id:, models:)
        @merchant_id = merchant_id
        @models = models
      end

      def call
        response = Client.fetch(url: SEARCH_URL, method: "POST", headers: HEADERS, body: request_body)
        Parser.call(json: response.body)
      end

      private

      attr_reader :merchant_id, :models

      # 同じ商品の別グレードの出品も個別に見るため、distinct で1件にまとめない
      def request_body
        filters = "merchant_id:#{Integer(merchant_id)} AND (#{models.map do |model|
          %(model_clean:"#{model}")
        end.join(' OR ')})"
        params = URI.encode_www_form(filters:, hitsPerPage: HITS_PER_PAGE, page: 0)
        { requests: [{ indexName: INDEX_NAME, params: }] }.to_json
      end
    end
  end
end
