module Api
  module V1
    module ProductMonitoring
      # 除外していない収集結果。crawl_setting_id でその収集設定の収集結果に絞る
      class CrawlResultsController < Api::ApplicationController
        PREVIEW_COUNT = 8
        # 語句の照合に使う列で、画面には出さない
        HIDDEN_COLUMNS = %i[normalized_name].freeze
        ExtractionCriteria = ::ProductMonitoring::Monitor::ExtractionCriteria
        MatchingCrawlResults = ::ProductMonitoring::Search::MatchingCrawlResults

        def index
          crawl_results = filtered_results
          if params[:crawl_setting_id].present?
            results = crawl_results.where(crawl_setting_id: params[:crawl_setting_id])
            render json: { crawl_results: results.order(id: :desc).as_json(except: HIDDEN_COLUMNS) }, status: :ok
          else
            render json: preview_results(crawl_results), status: :ok
          end
        end

        def search
          monitor = ::ProductMonitoring::Monitor.new(search_criteria)
          result = MatchingCrawlResults.call(monitor:, **search_query)
          render json: { crawl_results: result.listings.as_json(except: HIDDEN_COLUMNS), page: result.page,
                         per_page: result.per_page, has_more: result.has_more }, status: :ok
        rescue ExtractionCriteria::Invalid, MatchingCrawlResults::InvalidQuery => e
          render json: build_error_json(400, e.message, []), status: :bad_request
        end

        def destroy
          ::ProductMonitoring::CrawlResult.find(params[:id]).destroy!
          render json: {}, status: :ok
        end

        private

        def search_criteria
          filters = ExtractionCriteria::FIELDS.select { |key| params.key?(key) }.index_with { |key| params[key] }
          ExtractionCriteria.normalize(filters)
        end

        def search_query
          {
            sale_status: params[:sale_status].presence || "all",
            sort: params.fetch(:sort, "newest"),
            page: params.fetch(:page, 1)
          }
        end

        def filtered_results
          ::ProductMonitoring::CrawlResult.not_excluded_listing.not_excluded_seller
        end

        def preview_results(results)
          counts = results.group(:crawl_setting_id, :sold).count.map do |(id, sold), count|
            { crawl_setting_id: id, sold: sold, count: count }
          end
          preview = latest_results(results, counts.pluck(:crawl_setting_id).uniq)
          { crawl_results: preview.as_json(except: HIDDEN_COLUMNS), counts: counts }
        end

        # 全件に順位を付けて並べ替えないよう、収集設定ごとに id の新しい順で8件ずつ読む
        def latest_results(results, crawl_setting_ids)
          return [] if crawl_setting_ids.empty?

          latest = crawl_setting_ids.map do |id|
            "(#{results.where(crawl_setting_id: id).order(id: :desc).limit(PREVIEW_COUNT).to_sql})"
          end
          ::ProductMonitoring::CrawlResult.from("(#{latest.join(' UNION ALL ')}) product_monitoring_crawl_results")
                                          .order(crawl_setting_id: :desc, id: :desc)
        end
      end
    end
  end
end
