# トップの「今日の値下がり」に使う。出品ごとの価格は上書きで残らないので、最安値通知と同じ判定で下がったときだけ記録する
class CreateProductMonitoringLowestPriceDrops < ActiveRecord::Migration[8.1]
  def change
    create_table :product_monitoring_lowest_price_drops do |t|
      t.references :monitor, null: false, foreign_key: { to_table: :product_monitoring_monitors }, index: false
      t.integer :previous_price, null: false
      t.integer :price, null: false
      t.timestamps
    end
    add_index :product_monitoring_lowest_price_drops, %i[monitor_id created_at]
  end
end
