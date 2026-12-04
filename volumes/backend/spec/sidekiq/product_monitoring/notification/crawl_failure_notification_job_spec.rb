require "rails_helper"

RSpec.describe ProductMonitoring::Notification::CrawlFailureNotificationJob do
  it "取得の失敗を評価して通知すること" do
    allow(ProductMonitoring::Notification::CrawlFailureNotifier).to receive(:call)
    described_class.new.perform
    expect(ProductMonitoring::Notification::CrawlFailureNotifier).to have_received(:call)
  end

  it "10分ごとに評価するスケジュールがあること" do
    schedule = YAML.load_file(Rails.root.join("config/schedule.yml"))
    expect(schedule.values).to include("cron" => "*/10 * * * *", "class" => described_class.name)
  end
end
