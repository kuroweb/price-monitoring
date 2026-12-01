class ReplaceBackmarketWatchTables < ActiveRecord::Migration[8.1]
  def change
    drop_table :backmarket_watch_results do |t|
      t.references :backmarket_watch_target, null: false, foreign_key: true
      t.string :name, null: false
      t.integer :price
      t.string :condition
      t.string :memory
      t.string :storage
      t.string :cpu
      t.string :stock_status, null: false
      t.datetime :crawled_at, null: false
      t.timestamps
      t.index %i[backmarket_watch_target_id crawled_at]
    end
    drop_table :backmarket_watch_targets do |t|
      t.string :name, null: false
      t.string :url, null: false
      t.boolean :enabled, null: false, default: true
      t.timestamps
    end

    create_table :backmarket_monitoring_watch_targets do |t|
      t.string :name, null: false
      t.string :seller_url, null: false
      t.integer :merchant_id
      t.json :models, null: false, default: -> { "(json_array())" }
      t.boolean :enabled, null: false, default: true
      # 既定の10分は定期取得の起動間隔と同じで、間隔を選ばない監視対象は起動ごとに取得する
      t.integer :crawl_interval_minutes, null: false, default: 10
      t.datetime :crawl_enqueued_at
      t.timestamps
    end

    create_table :backmarket_monitoring_watch_results do |t|
      t.references :watch_target, null: false, foreign_key: { to_table: :backmarket_monitoring_watch_targets }
      t.bigint :listing_id, null: false
      t.string :name, null: false
      t.string :description
      t.string :grade
      t.integer :price, null: false
      t.integer :stock, null: false
      t.string :product_url, null: false
      t.datetime :crawled_at, null: false
      t.timestamps
      t.index %i[watch_target_id listing_id crawled_at], name: "idx_backmarket_monitoring_watch_results_on_listing"
    end
  end
end
