module Api
  module V1
    module ProductMonitoring
      class TodayOverviewsController < Api::ApplicationController
        def show
          overview = ::ProductMonitoring::Search::TodayOverview.call
          render json: {
            since: overview.since,
            price_drops: overview.price_drops.map { |drop| price_drop_json(drop) },
            new_arrivals: overview.new_arrivals.map { |arrival| new_arrival_json(arrival) }
          }, status: :ok
        end

        private

        def price_drop_json(drop)
          { monitor: monitor_json(drop.monitor), previous_price: drop.previous_price, price: drop.price,
            dropped_at: drop.dropped_at, drop_count: drop.drop_count, crawl_results: drop.listings.as_json }
        end

        def new_arrival_json(arrival)
          { monitor: monitor_json(arrival.monitor), count: arrival.total, crawl_results: arrival.listings.as_json }
        end

        def monitor_json(monitor)
          { id: monitor.id, name: monitor.name }
        end
      end
    end
  end
end
