FactoryBot.define do
  factory :backmarket_monitoring_watch_target, class: "BackmarketMonitoring::WatchTarget" do
    name    { "MacBook Air" }
    url     { "https://www.backmarket.co.jp/ja-jp/p/macbook-air/f50eb5c8-ec88-45ac-8e81-07ce06216a88" }
    enabled { true }
  end
end
