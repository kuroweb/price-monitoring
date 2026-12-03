require "sidekiq/web"
require "sidekiq/cron/web"

Rails.application.routes.draw do # rubocop:disable Metrics/BlockLength
  namespace :api do # rubocop:disable Metrics/BlockLength
    namespace :v1 do # rubocop:disable Metrics/BlockLength
      resource :current_user, only: %i[show]
      namespace :backmarket_monitoring do
        resources :watch_targets, only: %i[index create update destroy]
        resources :watch_results, only: %i[index]
      end
      namespace :product_monitoring do
        resources :crawl_settings, only: %i[index show create update destroy] do
          post :sync, on: :member
        end
        resources :crawl_results, only: %i[index destroy] do
          post :search, on: :collection
        end
        resources :monitors, only: %i[index create update destroy] do
          member do
            get :crawl_results
            get :summary
            post :aggregate_daily_market_prices
            get :transactions
          end
        end
        resource :today_overview, only: %i[show]
        resources :daily_market_prices, only: %i[index]
        resources :excluded_sellers, only: %i[index create destroy]
        resources :excluded_listings, only: %i[index create destroy]
      end
    end
  end

  get "up" => "rails/health#show", as: :rails_health_check

  # OmniAuth
  get "/auth/:provider/callback", to: "sessions#create"
  get "/auth/failure", to: "sessions#failure"
  get "/auth/csrf_token", to: "sessions#csrf_token"
  delete "/logout", to: "sessions#destroy"

  # OIDC test page
  get "/auth/test", to: "home#index"

  # TODO: ProductionでBasic認証をかける
  mount Sidekiq::Web, at: "/sidekiq"
end
