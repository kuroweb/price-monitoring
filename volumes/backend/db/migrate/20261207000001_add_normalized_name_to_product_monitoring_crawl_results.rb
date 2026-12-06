# 語句の部分一致を SQL で先に絞るため、Matcher と同じ正規化をした出品名を持つ
class AddNormalizedNameToProductMonitoringCrawlResults < ActiveRecord::Migration[8.1]
  BATCH_SIZE = 1000

  # 列を足す前のモデルの列一覧に左右されないよう、移行の中だけのモデルで読み書きする
  class CrawlResult < ActiveRecord::Base
    self.table_name = "product_monitoring_crawl_results"
  end

  def up
    # 出品名の比較は正規化後の完全な部分一致なので、照合順序を utf8mb4_bin にする
    add_column :product_monitoring_crawl_results, :normalized_name, :text, collation: "utf8mb4_bin"
    say_with_time("backfill normalized_name") do
      CrawlResult.where(normalized_name: nil).in_batches(of: BATCH_SIZE) { |batch| backfill(batch) }
    end
  end

  def down
    remove_column :product_monitoring_crawl_results, :normalized_name
  end

  private

  # 並行する保存が先に埋めた行は上書きしない。1000行分の SQL を移行の出力に出さない
  def backfill(batch)
    rows = batch.pluck(:id, :name)
    cases = rows.map do |id, name|
      normalized = ProductMonitoring::CrawlResult.normalize_for_match(name)
      "WHEN #{Integer(id)} THEN #{connection.quote(normalized)}"
    end
    CrawlResult.connection.update(<<~SQL.squish)
      UPDATE product_monitoring_crawl_results SET normalized_name = CASE id #{cases.join(' ')} END
      WHERE id IN (#{rows.map { |id, _| Integer(id) }.join(',')}) AND normalized_name IS NULL
    SQL
  end
end
