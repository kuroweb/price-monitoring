require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::EnqueueSyncJob do
  let(:sync_job) { BackmarketMonitoring::Crawling::SyncJob }

  before { allow(sync_job).to receive(:perform_async).and_return("jid") }

  it "有効な収集設定ごとに同期ジョブを積むこと" do
    enabled = create(:backmarket_monitoring_watch_target)
    disabled = create(:backmarket_monitoring_watch_target, enabled: false)

    described_class.new.perform

    expect(sync_job).to have_received(:perform_async).with(enabled.id)
    expect(sync_job).not_to have_received(:perform_async).with(disabled.id)
  end

  context "取得間隔で間引くとき" do
    let(:scheduled_at) { Time.zone.parse("2026-12-01 10:00") }
    let!(:watch_target) { create(:backmarket_monitoring_watch_target, crawl_interval_minutes: 30) }

    def perform_at(time)
      described_class.new.perform(time.to_f)
    end

    it "前回積んでから取得間隔が経つまで、同期ジョブを積まないこと" do
      [0, 10, 20].each { |minutes| perform_at(scheduled_at + minutes.minutes) }
      expect(sync_job).to have_received(:perform_async).with(watch_target.id).once

      perform_at(scheduled_at + 30.minutes)
      expect(sync_job).to have_received(:perform_async).with(watch_target.id).twice
    end

    it "積んだ時刻を収集設定に残し、更新日時は進めないこと" do
      expect { perform_at(scheduled_at) }.not_to(change { watch_target.reload.updated_at })
      expect(watch_target.crawl_enqueued_at).to eq(scheduled_at)
    end

    it "前回のジョブが残っていて積まれなかった回は、積んだ時刻を進めず、次の回で積むこと" do
      perform_at(scheduled_at)
      allow(sync_job).to receive(:perform_async).and_return(nil)
      perform_at(scheduled_at + 30.minutes)
      expect(watch_target.reload.crawl_enqueued_at).to eq(scheduled_at)

      allow(sync_job).to receive(:perform_async).and_return("jid")
      perform_at(scheduled_at + 40.minutes)
      expect(watch_target.reload.crawl_enqueued_at).to eq(scheduled_at + 40.minutes)
    end

    it "cron の起動が数分遅れても、取得間隔ちょうどの回で積むこと" do
      perform_at(scheduled_at + 3.minutes)
      perform_at(scheduled_at + 30.minutes)

      expect(sync_job).to have_received(:perform_async).with(watch_target.id).twice
    end

    it "10分なら、毎回積むこと" do
      watch_target.update!(crawl_interval_minutes: 10)

      [0, 10, 20].each { |minutes| perform_at(scheduled_at + minutes.minutes) }

      expect(sync_job).to have_received(:perform_async).with(watch_target.id).exactly(3).times
    end

    it "取得間隔を短くしたら、次の回から新しい間隔で積むこと" do
      perform_at(scheduled_at)
      watch_target.update!(crawl_interval_minutes: 10)
      perform_at(scheduled_at + 10.minutes)

      expect(sync_job).to have_received(:perform_async).with(watch_target.id).twice
    end
  end

  it "定期取得のスケジュールが、10分ごとに積んだ時刻を引数に渡すこと" do
    schedule = YAML.load_file(Rails.root.join("config/schedule.yml"))
    jobs = schedule.values.select { |job| job["class"] == described_class.name }

    expect(jobs).to contain_exactly(include("cron" => "*/10 * * * *", "date_as_argument" => true))
  end

  it "積むキューと同期のキューを、取得用の Sidekiq のプロセスが処理すること" do
    queues = YAML.load_file(Rails.root.join("config/sidekiq/crawl_process.yml"))[:queues].map(&:first)

    expect(queues).to include(*[described_class, sync_job].map { |job| job.get_sidekiq_options["queue"].to_s })
  end
end
