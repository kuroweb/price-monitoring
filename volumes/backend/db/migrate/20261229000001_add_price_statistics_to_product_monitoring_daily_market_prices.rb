class AddPriceStatisticsToProductMonitoringDailyMarketPrices < ActiveRecord::Migration[8.1]
  def change
    change_table :product_monitoring_daily_market_prices, bulk: true do |t|
      t.integer :median_transaction_price, after: :average_transaction_price,
                                           comment: "取引価格の中央値。取引が無い日と、この列を足す前の集計のままの日は NULL"
      t.integer :lowest_transaction_price, after: :median_transaction_price,
                                           comment: "最安取引価格。NULL の意味は `median_transaction_price` と同じ"
      t.integer :highest_transaction_price, after: :lowest_transaction_price,
                                            comment: "最高取引価格。NULL の意味は `median_transaction_price` と同じ"
    end
    change_table_comment :product_monitoring_daily_market_prices,
                         from: "商品モニタリングの日次相場を持つ。モニターごと・日ごとの平均取引価格と取引件数。",
                         to: "商品モニタリングの日次相場を持つ。モニターごと・日ごとの、取引価格の平均・中央値・最安・最高と取引件数。"
  end
end
