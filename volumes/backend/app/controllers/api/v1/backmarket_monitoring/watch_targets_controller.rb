module Api
  module V1
    module BackmarketMonitoring
      class WatchTargetsController < Api::ApplicationController
        before_action :set_watch_target, only: %i[update destroy]

        def index
          render json: { watch_targets: ::BackmarketMonitoring::WatchTarget.order(id: :desc).as_json }, status: :ok
        end

        def create
          watch_target = ::BackmarketMonitoring::WatchTarget.create!(watch_target_params)
          render json: watch_target.as_json, status: :ok
        end

        def update
          @watch_target.update!(watch_target_params)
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
          @watch_target = ::BackmarketMonitoring::WatchTarget.find(params.expect(:id))
        end
      end
    end
  end
end
