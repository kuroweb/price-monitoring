FactoryBot.define do
  factory :product_monitoring_crawl_result, class: "ProductMonitoring::CrawlResult" do
    association :crawl_setting, factory: :product_monitoring_crawl_setting, strategy: :create

    platform { "iosys" }
    sequence :external_id do |n|
      "external_id_#{n}"
    end
    name        { "name" }
    product_url { "https://example.com" }
    price       { 10_000 }
    sold        { nil }
    sold_at { nil }
    # 保存処理と同じく、出品名を正規化して持つ
    normalized_name { ProductMonitoring::CrawlResult.normalize_for_match(name) }

    # 除外は収集設定に属さないので、同じ出品（platform と external_id の組）を除外する
    trait :excluded do
      after(:create) do |result|
        ProductMonitoring::ExcludedListing.find_or_create_by!(result.slice(:platform, :external_id))
      end
    end

    after(:build) do |result|
      next if result.recency_at

      result.recency_at = if result.sold == true
                            result.sold_at
                          else
                            result.created_at || Time.current
                          end
    end
  end
end
