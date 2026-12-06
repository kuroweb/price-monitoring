class AddSoldAtIndexToProductMonitoringCrawlResults < ActiveRecord::Migration[8.1]
  def change
    # 日次相場の集計と取引の一覧は売れた日の期間で読むので、全件を走査しないようにする
    add_index :product_monitoring_crawl_results, :sold_at
  end
end
