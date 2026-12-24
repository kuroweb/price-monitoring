require "rails_helper"

RSpec.describe ProductMonitoring::Crawling::EnqueueSyncJob do
  let(:mercari) { ProductMonitoring::Crawling::Mercari::ListPage::SyncJob }
  let(:iosys) { ProductMonitoring::Crawling::Iosys::ListPage::SyncJob }

  before do
    ProductMonitoring::Crawling::UrlRouter::PLATFORMS.each do |platform|
      allow(platform::ListPage::SyncJob).to receive(:perform_async).and_return("jid")
    end
  end

  it "有効な設定ごとに、対象サイトの一覧ジョブを積むこと" do
    enabled = create(:product_monitoring_crawl_setting, search_keyword: "phone", platforms: ["mercari"],
                                                        search_urls: ["https://iosys.co.jp/items?q=phone"])
    disabled = create(:product_monitoring_crawl_setting, enabled: false, search_urls: ["https://iosys.co.jp/items?q=x"])

    described_class.new.perform

    expect(mercari).to have_received(:perform_async).with(enabled.id)
    expect(iosys).to have_received(:perform_async).with(enabled.id)
    expect(iosys).not_to have_received(:perform_async).with(disabled.id)
    expect(enabled.crawl_statuses.pluck(:platform)).to contain_exactly("mercari", "iosys")
    expect(disabled.crawl_statuses).to be_empty
  end

  it "URL が不正な設定があっても、ほかの設定の一覧ジョブを積むこと" do
    invalid = create(:product_monitoring_crawl_setting)
    invalid.update_column(:search_urls, ["https://example.com/search?q=x"]) # rubocop:disable Rails/SkipsModelValidations
    valid = create(:product_monitoring_crawl_setting, search_urls: ["https://iosys.co.jp/items?q=phone"])
    allow(Rails.logger).to receive(:error)

    described_class.new.perform

    expect(iosys).to have_received(:perform_async).with(valid.id)
    expect(Rails.logger).to have_received(:error).with(/#{invalid.id} has an invalid URL/)
  end

  context "取得間隔で間引くとき" do
    let(:scheduled_at) { Time.zone.parse("2026-12-01 10:00") }
    let!(:crawl_setting) do
      create(:product_monitoring_crawl_setting, crawl_interval_minutes: 30, search_keyword: "phone",
                                                platforms: ["mercari"], search_urls: ["https://iosys.co.jp/items?q=phone"])
    end

    def perform_at(time)
      described_class.new.perform(time.to_f)
    end

    it "前回積んでから取得間隔が経つまで、どのサイトの一覧ジョブも積まないこと" do
      [0, 10, 20].each { |minutes| perform_at(scheduled_at + minutes.minutes) }
      expect(iosys).to have_received(:perform_async).with(crawl_setting.id).once
      expect(mercari).to have_received(:perform_async).with(crawl_setting.id).once

      perform_at(scheduled_at + 30.minutes)
      expect(iosys).to have_received(:perform_async).with(crawl_setting.id).twice
      expect(mercari).to have_received(:perform_async).with(crawl_setting.id).twice
    end

    it "積んだ時刻を収集設定に残し、更新日時は進めないこと" do
      expect { perform_at(scheduled_at) }.not_to(change { crawl_setting.reload.updated_at })
      expect(crawl_setting.crawl_enqueued_at).to eq(scheduled_at)
    end

    it "前回のジョブが残っていて積まれなかったサイトがある回は、積んだ時刻を進めず、次の回で積むこと" do
      perform_at(scheduled_at)
      allow(mercari).to receive(:perform_async).and_return(nil)
      perform_at(scheduled_at + 30.minutes)
      expect(iosys).to have_received(:perform_async).with(crawl_setting.id).twice
      expect(crawl_setting.reload.crawl_enqueued_at).to eq(scheduled_at)

      allow(mercari).to receive(:perform_async).and_return("jid")
      perform_at(scheduled_at + 40.minutes)
      expect(crawl_setting.reload.crawl_enqueued_at).to eq(scheduled_at + 40.minutes)
    end

    it "cron の起動が数分遅れても、取得間隔ちょうどの回で積むこと" do
      perform_at(scheduled_at + 3.minutes)
      perform_at(scheduled_at + 30.minutes)

      expect(iosys).to have_received(:perform_async).with(crawl_setting.id).twice
    end

    it "10分なら、毎回積むこと" do
      crawl_setting.update!(crawl_interval_minutes: 10)

      [0, 10, 20].each { |minutes| perform_at(scheduled_at + minutes.minutes) }

      expect(iosys).to have_received(:perform_async).with(crawl_setting.id).exactly(3).times
    end

    it "取得間隔を短くしたら、次の回から新しい間隔で積むこと" do
      perform_at(scheduled_at)
      crawl_setting.update!(crawl_interval_minutes: 10)
      perform_at(scheduled_at + 10.minutes)

      expect(iosys).to have_received(:perform_async).with(crawl_setting.id).twice
    end
  end

  it "定期取得のスケジュールが、10分ごとに積んだ時刻を引数に渡すこと" do
    schedule = YAML.load_file(Rails.root.join("config/schedule.yml"))
    jobs = schedule.values.select { |job| job["class"] == described_class.name }

    expect(jobs).to contain_exactly(include("cron" => "*/10 * * * *", "date_as_argument" => true))
  end
end
