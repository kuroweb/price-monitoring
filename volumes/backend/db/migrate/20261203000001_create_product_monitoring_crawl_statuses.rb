class CreateProductMonitoringCrawlStatuses < ActiveRecord::Migration[8.1]
  def change
    # 一覧の取得はサイトごとのジョブなので、収集設定とサイトの組で取得の成否を持つ
    create_table :product_monitoring_crawl_statuses do |t|
      t.references :crawl_setting, null: false, index: false,
                                   foreign_key: { to_table: :product_monitoring_crawl_settings }
      t.string :platform, null: false
      t.datetime :last_succeeded_at
      t.datetime :last_failed_at
      t.string :last_error
      t.datetime :failure_notified_at
      t.timestamps
    end
    add_index :product_monitoring_crawl_statuses, %i[crawl_setting_id platform], unique: true
  end
end
