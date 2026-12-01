module Api
  module V1
    module BackmarketMonitoring
      class WatchResultsController < Api::ApplicationController
        RESULT_ATTRIBUTES = %i[listing_id name description grade price stock product_url crawled_at].freeze

        def index
          watch_targets = ::BackmarketMonitoring::WatchTarget.order(id: :desc)
          listings = ::BackmarketMonitoring::WatchResult.latest_per_listing.where(watch_target: watch_targets)
                                                        .where("stock > 0").order(:price, :listing_id)
                                                        .group_by(&:watch_target_id)
          sections = watch_targets.filter_map { |target| section(target, listings.fetch(target.id, [])) }
          render json: { watch_result_sections: sections }, status: :ok
        end

        private

        def section(watch_target, watch_results)
          return if watch_results.empty?

          {
            watch_target_id: watch_target.id,
            watch_target_name: watch_target.name,
            seller_url: watch_target.seller_url,
            watch_results: watch_results.as_json(only: RESULT_ATTRIBUTES)
          }
        end
      end
    end
  end
end
