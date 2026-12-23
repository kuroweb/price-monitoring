class ChangeCrawlIntervalMinutesDefaultToOneHour < ActiveRecord::Migration[8.1]
  def change
    change_column_default :product_monitoring_crawl_settings, :crawl_interval_minutes, from: 10, to: 60
    change_column_default :backmarket_monitoring_watch_targets, :crawl_interval_minutes, from: 10, to: 60
  end
end
