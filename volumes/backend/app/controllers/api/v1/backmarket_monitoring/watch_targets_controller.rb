module Api
  module V1
    module BackmarketMonitoring
      class WatchTargetsController < Api::ApplicationController
        rescue_from ArgumentError, with: :invalid_watch_target

        before_action :set_watch_target, only: %i[update destroy]

        def index
          render json: { watch_targets: ::BackmarketMonitoring::WatchTarget.order(id: :desc).as_json }, status: :ok
        end

        def create
          watch_target = ::BackmarketMonitoring::WatchTarget::Writer.call(
            watch_target: ::BackmarketMonitoring::WatchTarget.new, params: watch_target_params
          )
          render json: watch_target.as_json, status: :ok
        end

        def update
          ::BackmarketMonitoring::WatchTarget::Writer.call(watch_target: @watch_target, params: watch_target_params)
          render json: @watch_target.as_json, status: :ok
        end

        def destroy
          @watch_target.destroy!
          render json: {}, status: :ok
        end

        private

        def watch_target_params
          params.permit(:name, :seller_url, :enabled, :crawl_interval_minutes, models: [])
        end

        def set_watch_target
          @watch_target = ::BackmarketMonitoring::WatchTarget.find(params.permit(:id)[:id])
        end

        def invalid_watch_target(error)
          render json: build_error_json(400, error.message, []), status: :bad_request
        end
      end
    end
  end
end
