# 除外を収集設定ごとの行の印から、収集設定に属さない出品の組に移す。除外する出品者と同じく読み出し時に外す
class CreateProductMonitoringExcludedListings < ActiveRecord::Migration[8.1]
  def up
    create_table :product_monitoring_excluded_listings do |t|
      t.string :platform, null: false
      t.string :external_id, null: false
      t.timestamps
    end
    add_index :product_monitoring_excluded_listings, %i[platform external_id], unique: true

    # どれかの収集設定で除外した出品は、すべての収集設定で除外する。除外した日時は最初に除外した日時にする
    execute <<~SQL.squish
      INSERT INTO product_monitoring_excluded_listings (platform, external_id, created_at, updated_at)
      SELECT platform, external_id, MIN(excluded_at), MIN(excluded_at)
      FROM product_monitoring_crawl_results
      WHERE excluded_at IS NOT NULL
      GROUP BY platform, external_id
    SQL
  end

  def down
    drop_table :product_monitoring_excluded_listings
  end
end
