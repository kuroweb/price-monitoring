module ProductMonitoring
  module Crawling
    module Mercari
      module ListPage
        class Crawler
          MAX_PAGES = 5
          # 実際の1ページの件数（メルカリは120件）より大きくする。超えた分は取得しないので、一覧を最後まで取得できなかったとする
          MAX_RESULTS_PER_PAGE = 200
          # 1ページの描画とスクロールに十数秒かかる
          TIMEOUT_SECONDS = 180
          MAX_SCROLLS = 60
          # セルは表示範囲に入ってから描画され、遅れて出たセルや描き直されるセルもあるので、未描画のセルを表示範囲へ動かし、全セルが描画済みの時点の HTML を返す
          RENDER_SCRIPT = <<~JS.freeze
            () => {
              const cells = [...document.querySelectorAll("li[data-testid='item-cell']")];
              const pending = cells.find((cell) => !cell.querySelector("a"));
              pending?.scrollIntoView({ block: "center" });
              const empty = document.querySelector("[data-testid='item-grid-empty-state']") !== null;
              const rendered = cells.length === 0 ? empty : pending === undefined;
              return rendered ? document.documentElement.outerHTML : null;
            }
          JS
          MAX_RESPONSE_BYTES = 10 * 1024 * 1024

          def self.call(...)
            new(...).call
          end

          def initialize(crawl_setting:)
            @crawl_setting = crawl_setting
            @listings = {}
            @truncated = false
          end

          # 設定の検索結果URLのうちメルカリの分を、ページを送りながら取得する。全URLが失敗したらジョブを失敗にして再試行する。
          # 一覧から消えた出品を詳細で確かめるため、取得した全URLのページを欠けなく読めたかも返す。ページ数の上限で止めても、外れた出品は詳細で確かめるので欠けとしない
          def call
            succeeded = UrlRouter.call(crawl_setting:).fetch(Mercari, []).map { |url| crawl(url) }
            raise "All search URLs failed" if succeeded.present? && succeeded.none?

            { listings: listings.values, complete: succeeded.present? && succeeded.all? && !truncated }
          end

          private

          attr_reader :crawl_setting, :listings, :truncated

          def crawl(url)
            fetch_pages(URI.parse(url)).each { |result| listings[result[:external_id]] ||= result }
            true
          rescue StandardError => e
            Rails.logger.warn("Crawl failed for #{url.split('?', 2).first}: #{e.class}: #{e.message}")
            CrawlStatus::Recorder.failed(crawl_setting:, platform: SearchUrl::PLATFORM)
            false
          end

          # 途中で失敗したURLの出品は使わないので、URLのページをすべて取得してから返す
          def fetch_pages(uri)
            results = []
            Timeout.timeout(TIMEOUT_SECONDS) do
              MAX_PAGES.times do
                html, seller_ids = fetch_page(uri)
                page_results, uri = Parser.call(uri, Nokogiri::HTML(html), seller_ids)
                @truncated = true if page_results.size > MAX_RESULTS_PER_PAGE
                results.concat(page_results.first(MAX_RESULTS_PER_PAGE))
                return results if uri.nil?
              end
            end
            results
          end

          # JavaScript で描画するので、描画を待ってスクロールしてから HTML を取り出す
          def fetch_page(uri)
            Client.execute(allow_style_host: SearchUrl::STYLE_HOST) do |page|
              seller_ids = SellerIds.observe(page)
              failures = observe_failures(page)
              status = page.goto(uri.to_s)&.status
              raise "Non-success HTTP response: #{status}" unless status&.between?(200, 299)

              validate_url(page)
              Kernel.sleep(2)
              [checked_content(page, render_all(page, failures)), seller_ids.call]
            end
          end

          # すべてのセルが描画されるまでスクロールし、そのときの HTML を返す。描画しきれなければ一覧を最後まで取得できなかったとする
          def render_all(page, failures)
            MAX_SCROLLS.times do
              html = page.evaluate(RENDER_SCRIPT)
              return html if html

              Kernel.sleep(0.2)
            end
            @truncated = true
            log_render_failures(failures)
            nil
          end

          # サイトの変更で描画が止まったときに原因を追えるよう、ページのエラーと失敗した通信を記録する
          def observe_failures(page)
            errors = []
            requests = Hash.new(0)
            page.on("pageerror", ->(error) { errors << error.message.to_s.sub(/\?.*/m, "")[0, 200] })
            page.on("requestfailed", lambda { |request|
              requests["#{request.resource_type} #{URI.parse(request.url).host}"] += 1
            })
            { errors:, requests: }
          end

          def log_render_failures(failures)
            Rails.logger.warn("Mercari search page not fully rendered: " \
                              "page_errors=#{failures[:errors].uniq.first(3)} " \
                              "failed_requests=#{failures[:requests].sort.to_h}")
          end

          # リダイレクトで別のホストへ移っていないことを確かめる
          def validate_url(page)
            uri = URI.parse(page.url)
            valid = uri.scheme == "https" && uri.host == SearchUrl::HOST && uri.port == 443
            raise "Unexpected page URL" unless valid && uri.userinfo.nil?
          end

          def checked_content(page, html)
            validate_url(page)
            html ||= page.content
            raise "Response exceeds size limit" if html.bytesize > MAX_RESPONSE_BYTES

            html
          end
        end
      end
    end
  end
end
