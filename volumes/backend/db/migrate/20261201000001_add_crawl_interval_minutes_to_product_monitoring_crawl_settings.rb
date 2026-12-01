class AddCrawlIntervalMinutesToProductMonitoringCrawlSettings < ActiveRecord::Migration[8.1]
  def change
    # 既定の10分は定期取得の起動間隔と同じで、間隔を選ばない設定は起動ごとに取得する
    add_column :product_monitoring_crawl_settings, :crawl_interval_minutes, :integer, null: false, default: 10
    add_column :product_monitoring_crawl_settings, :crawl_enqueued_at, :datetime
  end
end
