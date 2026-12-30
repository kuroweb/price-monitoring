module Api
  module V1
    module ProductMonitoring
      class CrawlSettingsController < Api::ApplicationController
        rescue_from ArgumentError, with: :invalid_settings

        before_action :set_crawl_setting, only: %i[show update destroy sync]

        def index
          crawl_settings = ::ProductMonitoring::CrawlSetting.order(id: :desc).includes(:crawl_statuses)
          render json: { crawl_settings: crawl_settings.map { |crawl_setting| crawl_setting_json(crawl_setting) } },
                 status: :ok
        end

        def show
          render json: crawl_setting_json(@crawl_setting), status: :ok
        end

        def create
          crawl_setting = ::ProductMonitoring::CrawlSetting::Writer.call(
            crawl_setting: ::ProductMonitoring::CrawlSetting.new, params: upsert_params
          )
          render json: crawl_setting_json(crawl_setting), status: :ok
        end

        def update
          ::ProductMonitoring::CrawlSetting::Writer.call(
            crawl_setting: @crawl_setting, params: upsert_params
          )
          render json: crawl_setting_json(@crawl_setting), status: :ok
        end

        def destroy
          if @crawl_setting.destroy
            render json: {}, status: :ok
          else
            render json: build_error_json(400, "Bad Request.", []), status: :bad_request
          end
        end

        def sync
          platforms = ::ProductMonitoring::Crawling::UrlRouter.call(crawl_setting: @crawl_setting).keys
          ::ProductMonitoring::CrawlStatus::Recorder.prepare(crawl_setting: @crawl_setting, platforms:)
          platforms.each { |platform| platform::ListPage::SyncJob.perform_async(@crawl_setting.id, true) }
          render json: {}, status: :accepted
        end

        private

        def upsert_params
          # permit は不正な型の値を黙って落とし、条件なしで保存してしまうため、保存条件は params から直接読む
          columns = ::ProductMonitoring::CrawlSetting::Writer::CONDITION_COLUMNS
          conditions = columns.select { |key| params.key?(key) }.index_with { |key| params[key] }
          params.permit(:name, :enabled, :crawl_interval_minutes, :search_keyword, platforms: [], search_urls: [])
                .to_h.merge(conditions)
        end

        def crawl_setting_json(crawl_setting)
          policy = ::ProductMonitoring::CrawlStatus::StallPolicy
          statuses = crawl_setting.crawl_statuses.sort_by(&:platform).map do |status|
            status.as_json(only: %i[platform last_succeeded_at last_failed_at])
                  .merge("failing" => policy.failing?(status), "stalled" => policy.stalled?(status))
          end
          crawl_setting.as_json.merge("crawl_statuses" => statuses)
        end

        def set_crawl_setting
          @crawl_setting = ::ProductMonitoring::CrawlSetting.find(params[:id])
        end

        def invalid_settings(error)
          render json: build_error_json(400, error.message, []), status: :bad_request
        end
      end
    end
  end
end
