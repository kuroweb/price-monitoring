class RenameBackmarketMonitoringTables < ActiveRecord::Migration[8.1]
  def change
    rename_table :backmarket_watch_targets, :backmarket_monitoring_watch_targets
    rename_table :backmarket_watch_results, :backmarket_monitoring_watch_results
    rename_column :backmarket_monitoring_watch_results, :backmarket_watch_target_id, :watch_target_id
  end
end
