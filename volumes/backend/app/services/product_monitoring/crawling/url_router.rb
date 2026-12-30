module ProductMonitoring
  module Crawling
    class UrlRouter
      PLATFORMS = [Mercari, Iosys, Janpara, YahooFleamarket, YahooAuction, TreasureFactory].freeze
      ORIGIN_ERROR = "検索結果URLは https:// で始め、ユーザー名とポート番号を含めないでください".freeze

      def self.call(...)
        new(...).call
      end

      def initialize(crawl_setting:)
        @crawl_setting = crawl_setting
      end

      def call
        (generated_urls + crawl_setting.search_urls).each_with_object({}) do |url, urls_by_platform|
          (urls_by_platform[route(url)] ||= []) << url
        end
      end

      private

      attr_reader :crawl_setting

      def generated_urls
        crawl_setting.platforms.flat_map do |name|
          search_url = PLATFORMS.find { |platform| name == platform::ListPage::SearchUrl::PLATFORM }::ListPage::SearchUrl
          search_url.build(crawl_setting.search_keyword)
        end
      end

      def route(url)
        validate_url(url)
        uri = URI.parse(url)
        validate_uri(uri)
        platform = PLATFORMS.find { |candidate| uri.host&.downcase == candidate::ListPage::SearchUrl::HOST }
        raise ArgumentError, "検索結果URLのサイトには対応していません" unless platform

        search_url = platform::ListPage::SearchUrl
        raise ArgumentError, "検索結果URLには、サイトの検索結果ページのURLを指定してください" unless uri.path.match?(search_url::PATH)

        search_url.validate(uri)
        platform
      rescue URI::InvalidURIError
        raise ArgumentError, "検索結果URLの形式が正しくありません"
      end

      def validate_url(url)
        raise ArgumentError, "検索結果URLの形式が正しくありません" unless url.is_a?(String)
        # 検索結果URLの長さは Writer が先に確かめるので、ここで超えるのは検索ワードから作ったURL
        raise ArgumentError, "検索ワードが長すぎます。短くしてください" if url.bytesize > 2048
        raise ArgumentError, "検索結果URLに空白と制御文字は使用できません" if url.match?(/[\x00-\x20\x7f]/)
        # mailto:x や gid:x は URI.parse が URI::InvalidURIError 以外の例外にするので、解析する前に拒む
        raise ArgumentError, ORIGIN_ERROR unless url.match?(%r{\Ahttps://}i)
      end

      def validate_uri(uri)
        return if uri.userinfo.nil? && (uri.port.nil? || uri.port == 443)

        raise ArgumentError, ORIGIN_ERROR
      end
    end
  end
end
