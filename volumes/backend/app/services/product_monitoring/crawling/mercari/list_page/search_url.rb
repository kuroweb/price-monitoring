module ProductMonitoring
  module Crawling
    module Mercari
      module ListPage
        module SearchUrl
          HOST = "jp.mercari.com".freeze
          # ページの描画中に CSS のチャンクを読み込み、読み込めないとエラー画面になる
          STYLE_HOST = "web-jp-assets-v2.mercdn.net".freeze
          PATH = %r{\A/search\z}
          PLATFORM = "mercari".freeze

          def self.build(keyword)
            ["https://#{HOST}/search?#{URI.encode_www_form(keyword: keyword)}"]
          end

          def self.validate(uri)
            raise ArgumentError, "メルカリの検索結果URLには、検索条件（? より後）を含めてください" if uri.query.to_s.empty?
          end
        end
      end
    end
  end
end
