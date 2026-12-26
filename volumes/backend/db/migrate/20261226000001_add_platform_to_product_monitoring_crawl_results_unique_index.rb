class AddPlatformToProductMonitoringCrawlResultsUniqueIndex < ActiveRecord::Migration[8.1]
  def change
    change_table :product_monitoring_crawl_results, bulk: true do |t|
      t.index %i[crawl_setting_id platform external_id], unique: true
      t.remove_index %i[crawl_setting_id external_id], unique: true
    end
  end
end
