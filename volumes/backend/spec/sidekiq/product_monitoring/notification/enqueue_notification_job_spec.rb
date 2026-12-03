require "rails_helper"

RSpec.describe ProductMonitoring::Notification::EnqueueNotificationJob do
  it "値下がりを記録するため、通知が無効なモニターも含めて評価ジョブを投入すること" do
    enabled = ProductMonitoring::Monitor.create!(name: "有効", enabled: true)
    newest = ProductMonitoring::Monitor.create!(name: "新着", newest_notification_enabled: true)
    disabled = ProductMonitoring::Monitor.create!(name: "無効", enabled: false)
    allow(ProductMonitoring::Notification::NotificationJob).to receive(:perform_bulk)

    described_class.new.perform

    expect(ProductMonitoring::Notification::NotificationJob).to have_received(:perform_bulk)
      .with([[enabled.id], [newest.id], [disabled.id]])
  end
end
