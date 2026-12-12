class AddKeywordsTextToProductMonitoringConditions < ActiveRecord::Migration[8.1]
  def change
    # 語句の配列からは入力したダブルクォートを戻せないので、入力欄の表記を別に持つ。照合には使わない
    %i[product_monitoring_crawl_settings product_monitoring_monitors].each do |table|
      add_column table, :required_keywords_text, :text
      add_column table, :negative_keywords_text, :text
    end
  end
end
