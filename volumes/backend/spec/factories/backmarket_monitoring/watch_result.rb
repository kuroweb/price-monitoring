FactoryBot.define do
  factory :backmarket_monitoring_watch_result, class: "BackmarketMonitoring::WatchResult" do
    association :watch_target, factory: :backmarket_monitoring_watch_target, strategy: :create

    name         { "MacBook Air" }
    price        { 100_000 }
    condition    { "Aグレード" }
    memory       { "16 GB" }
    storage      { "256 GB" }
    cpu          { "Apple M2 8-コア" }
    stock_status { "in_stock" }
    crawled_at   { Time.current }

    trait :out_of_stock do
      price        { nil }
      condition    { nil }
      memory       { nil }
      storage      { nil }
      cpu          { nil }
      stock_status { "out_of_stock" }
    end
  end
end
