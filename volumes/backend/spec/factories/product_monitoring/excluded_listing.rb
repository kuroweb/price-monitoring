FactoryBot.define do
  factory :product_monitoring_excluded_listing, class: "ProductMonitoring::ExcludedListing" do
    platform { "mercari" }
    sequence :external_id do |n|
      "m#{n}"
    end
  end
end
