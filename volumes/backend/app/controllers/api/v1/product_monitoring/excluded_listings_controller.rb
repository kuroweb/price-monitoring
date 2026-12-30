module Api
  module V1
    module ProductMonitoring
      class ExcludedListingsController < Api::ApplicationController
        rescue_from ArgumentError, with: :invalid_excluded_listing

        def index
          excluded_listings = ::ProductMonitoring::ExcludedListing.order(id: :desc).to_a
          latest = latest_crawl_results(excluded_listings)
          render json: {
            excluded_listings: excluded_listings.map do |listing|
              listing.as_json.merge(display_fields(latest[[listing.platform, listing.external_id]]))
            end
          }, status: :ok
        end

        def create
          params = self.params.permit(:platform, :external_id)
          excluded_listing = ::ProductMonitoring::ExcludedListing::Writer.call(params:)
          render json: excluded_listing.as_json, status: :ok
        end

        def destroy
          ::ProductMonitoring::ExcludedListing.find(params.permit(:id)[:id]).destroy!
          render json: {}, status: :ok
        end

        private

        # 除外は収集設定に属さないので、名前・商品ページ・画像は同じ出品の最新の収集結果から引く
        def latest_crawl_results(excluded_listings)
          keys = excluded_listings.to_set { |listing| [listing.platform, listing.external_id] }
          ::ProductMonitoring::CrawlResult.where(external_id: keys.map(&:last)).order(:id)
                                          .select { |result| keys.include?([result.platform, result.external_id]) }
                                          .index_by { |result| [result.platform, result.external_id] }
        end

        # 収集結果が残っていなければ null を返す
        def display_fields(crawl_result)
          { "name" => crawl_result&.name, "product_url" => crawl_result&.product_url,
            "thumbnail_url" => crawl_result&.thumbnail_url }
        end

        def invalid_excluded_listing(error)
          render json: build_error_json(400, error.message, []), status: :bad_request
        end
      end
    end
  end
end
