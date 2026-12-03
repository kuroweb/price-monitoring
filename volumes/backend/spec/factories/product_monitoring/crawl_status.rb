FactoryBot.define do
  factory :product_monitoring_crawl_status, class: "ProductMonitoring::CrawlStatus" do
    crawl_setting factory: :product_monitoring_crawl_setting
    platform { "iosys" }
  end
end
