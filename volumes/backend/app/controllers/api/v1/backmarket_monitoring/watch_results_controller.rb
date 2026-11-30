module Api
  module V1
    module BackmarketMonitoring
      class WatchResultsController < Api::ApplicationController
        LIMIT_PER_TARGET = 5
        RESULT_ATTRIBUTES = %i[name price condition memory storage cpu stock_status crawled_at].freeze

        def index
          watch_targets = ::BackmarketMonitoring::WatchTarget.includes(:watch_results).order(id: :desc)
          render json: { watch_result_sections: watch_targets.filter_map { |target| section(target) } }, status: :ok
        end

        private

        def section(watch_target)
          watch_results = watch_target.watch_results.sort_by(&:crawled_at).reverse.first(LIMIT_PER_TARGET)
          return if watch_results.empty?

          {
            watch_target_id: watch_target.id,
            watch_target_name: watch_target.name,
            url: watch_target.url,
            watch_results: watch_results.as_json(only: RESULT_ATTRIBUTES)
          }
        end
      end
    end
  end
end
