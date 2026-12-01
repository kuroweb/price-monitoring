# 除外は product_monitoring_excluded_listings で表すので、行の印と、それを先頭寄りに持つ最安値のインデックスを置き換える
class RemoveExcludedAtFromProductMonitoringCrawlResults < ActiveRecord::Migration[8.1]
  INDEX_NAME = "idx_monitoring_crawl_results_lowest_price".freeze

  def up
    remove_index :product_monitoring_crawl_results, name: INDEX_NAME
    add_index :product_monitoring_crawl_results, %i[sold price id], name: INDEX_NAME
    remove_column :product_monitoring_crawl_results, :excluded_at
  end

  # 除外した出品の行すべてに、除外した日時を戻す
  def down
    add_column :product_monitoring_crawl_results, :excluded_at, :datetime, after: :ends_at
    execute <<~SQL.squish
      UPDATE product_monitoring_crawl_results
      INNER JOIN product_monitoring_excluded_listings excluded_listings
        ON excluded_listings.platform = product_monitoring_crawl_results.platform
        AND excluded_listings.external_id = product_monitoring_crawl_results.external_id
      SET product_monitoring_crawl_results.excluded_at = excluded_listings.created_at
    SQL
    remove_index :product_monitoring_crawl_results, name: INDEX_NAME
    add_index :product_monitoring_crawl_results, %i[sold excluded_at price id], name: INDEX_NAME
  end
end
