FactoryBot.define do
  factory :backmarket_monitoring_watch_result, class: "BackmarketMonitoring::WatchResult" do
    association :watch_target, factory: :backmarket_monitoring_watch_target, strategy: :create

    sequence(:listing_id) { |n| 339_000 + n }
    name        { "Mac Studio (M1 series)" }
    description { "Apple M1 Max 10-コア - 24-コア GPU • 1000 GB • RAM 32GB" }
    grade       { "Aグレード" }
    price       { 190_000 }
    stock       { 4 }
    product_url { "https://www.backmarket.co.jp/ja-jp/p/mac-studio/60ba5edd-7dca-4497-84cb-2c8526e60aab?l=10" }
    crawled_at  { Time.current }
  end
end
