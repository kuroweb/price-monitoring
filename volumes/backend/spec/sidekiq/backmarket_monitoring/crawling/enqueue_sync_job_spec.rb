require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::EnqueueSyncJob do
  let(:sync_job) { BackmarketMonitoring::Crawling::SyncJob }

  before { allow(sync_job).to receive(:perform_bulk) }

  it "有効な監視対象ごとに同期ジョブを積むこと" do
    enabled = create(:backmarket_monitoring_watch_target)
    create(:backmarket_monitoring_watch_target, enabled: false)

    described_class.new.perform

    expect(sync_job).to have_received(:perform_bulk).with([[enabled.id]])
  end

  it "8時から23時まで15分ごとに積むよう、定期実行に登録されていること" do
    schedule = YAML.load_file(Rails.root.join("config/schedule.yml"))

    expect(schedule.values).to include("cron" => "*/15 8-23 * * *", "class" => described_class.name)
  end

  it "積むキューと同期のキューを、取得用の Sidekiq のプロセスが処理すること" do
    queues = YAML.load_file(Rails.root.join("config/sidekiq/crawl_process.yml"))[:queues].map(&:first)

    expect(queues).to include(*[described_class, sync_job].map { |job| job.get_sidekiq_options["queue"].to_s })
  end
end
