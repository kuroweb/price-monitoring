class RemoveFailureNotifiedAtFromProductMonitoringCrawlStatuses < ActiveRecord::Migration[8.1]
  def change
    remove_column :product_monitoring_crawl_statuses, :failure_notified_at, :datetime,
                  after: :last_failed_at, comment: "取得の失敗を Discord に通知した日時。復旧を通知したら NULL に戻す"
  end
end
