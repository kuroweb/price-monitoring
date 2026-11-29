class RemoveDiscordEnabledFromProductMonitoringMonitors < ActiveRecord::Migration[8.1]
  def change
    remove_column :product_monitoring_monitors, :discord_enabled, :boolean, null: false, default: false
  end
end
