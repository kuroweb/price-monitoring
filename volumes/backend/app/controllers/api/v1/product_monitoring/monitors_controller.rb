module Api
  module V1
    module ProductMonitoring
      class MonitorsController < Api::ApplicationController
        TRANSACTIONS_MAX_DAYS = ::ProductMonitoring::Aggregation::AggregateDailyMarketPrices::PERIOD_DAYS
        HIDDEN_COLUMNS = %i[last_lowest_signature newest_notified_until].freeze

        rescue_from ArgumentError, with: :invalid_settings
        before_action :set_monitor,
                      only: %i[update destroy crawl_results summary aggregate_daily_market_prices transactions]

        def index
          render json: {
            monitors: ::ProductMonitoring::Monitor.order(id: :desc).as_json(except: HIDDEN_COLUMNS),
            discord_configured: ::ProductMonitoring::Notification::DiscordWebhook.configured?
          }, status: :ok
        end

        def create
          setting = ::ProductMonitoring::Monitor::Writer.call(monitor: ::ProductMonitoring::Monitor.new,
                                                              params: upsert_params)
          render json: setting.as_json(except: HIDDEN_COLUMNS), status: :ok
        end

        def update
          ::ProductMonitoring::Monitor::Writer.call(monitor: @monitor,
                                                    params: upsert_params)
          render json: @monitor.as_json(except: HIDDEN_COLUMNS), status: :ok
        end

        def destroy
          @monitor.destroy!
          render json: {}, status: :ok
        end

        def crawl_results
          render json: (detail_request? ? detail_crawl_results : list_crawl_results), status: :ok
        end

        def summary
          lowest = ::ProductMonitoring::Search::LowestCrawlResults.call(monitor: @monitor).first
          average = ::ProductMonitoring::Aggregation::RecentAverageTransactionPrice.call(monitor: @monitor)
          render json: { lowest_price: lowest&.price, recent_average_transaction_price: average }, status: :ok
        end

        def aggregate_daily_market_prices
          ::ProductMonitoring::Aggregation::AggregateDailyMarketPrices.call(monitor: @monitor)
          render json: {}, status: :ok
        end

        def transactions
          period = params.permit(:start_date, :end_date)
          start_date = parse_date("開始日", period[:start_date])
          end_date = parse_date("終了日", period[:end_date])
          if end_date < start_date || (end_date - start_date).to_i >= TRANSACTIONS_MAX_DAYS
            raise ArgumentError, "期間は開始日から#{TRANSACTIONS_MAX_DAYS}日以内で指定してください"
          end

          results = ::ProductMonitoring::Aggregation::Transactions.call(
            monitor: @monitor, start_date:, end_date:
          )
          render json: { transactions: results.sort_by(&:sold_at).reverse.as_json }, status: :ok
        end

        private

        def detail_request?
          params[:sale_status].present? || params[:sort].present? || params.key?(:page)
        end

        def detail_crawl_results
          result = ::ProductMonitoring::Search::MatchingCrawlResults.call(
            monitor: @monitor,
            sale_status: params[:sale_status].presence || "all",
            sort: params[:sort].presence || "newest",
            # 配列などの不正な値は permit が落として nil になり、MatchingCrawlResults が 400 にする
            page: params.with_defaults(page: 1).permit(:page)[:page]
          )
          { crawl_results: result.listings.as_json, page: result.page, per_page: result.per_page,
            has_more: result.has_more }
        end

        def list_crawl_results
          { crawl_results: ::ProductMonitoring::Search::NewestCrawlResults.call(monitor: @monitor).as_json,
            page: nil, per_page: nil, has_more: nil }
        end

        def parse_date(label, value)
          # Date.iso8601 は 20261101 や 2026-W44-7 も読むので、先に形式を確かめる
          raise ArgumentError unless value.to_s.match?(/\A\d{4}-\d{2}-\d{2}\z/)

          Date.iso8601(value)
        rescue ArgumentError
          raise ArgumentError, "#{label}は YYYY-MM-DD の形式で指定してください"
        end

        def upsert_params
          # permit は不正な型の値を黙って落とし、条件なしで保存してしまうため、抽出条件は params から直接読む
          fields = ::ProductMonitoring::Monitor::ExtractionCriteria::FIELDS
          conditions = fields.select { |key| params.key?(key) }.index_with { |key| params[key] }
          params.permit(:name, :enabled, :newest_notification_enabled).to_h.merge(conditions)
        end

        def set_monitor
          @monitor = ::ProductMonitoring::Monitor.find(params.permit(:id)[:id])
        end

        def invalid_settings(error)
          render json: build_error_json(400, error.message, []), status: :bad_request
        end
      end
    end
  end
end
