FactoryBot.define do
  factory :backmarket_monitoring_watch_target, class: "BackmarketMonitoring::WatchTarget" do
    name        { "Likewize Mac" }
    seller_url  { "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc" }
    merchant_id { 14 }
    models      { ["mac studio", "mac mini"] }
    enabled     { true }
  end
end
