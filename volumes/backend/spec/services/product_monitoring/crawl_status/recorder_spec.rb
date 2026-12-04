require "rails_helper"

RSpec.describe ProductMonitoring::CrawlStatus::Recorder do
  let(:crawl_setting) { create(:product_monitoring_crawl_setting) }
  let(:iosys) { ProductMonitoring::Crawling::Iosys }
  let(:mercari) { ProductMonitoring::Crawling::Mercari }
  let(:status) { crawl_setting.crawl_statuses.find_by!(platform: "iosys") }

  before { described_class.prepare(crawl_setting:, platforms: [iosys]) }

  describe ".prepare" do
    it "サイトごとの行を作り、既存の行は変えないこと" do
      status.update!(last_succeeded_at: 1.hour.ago)
      described_class.prepare(crawl_setting:, platforms: [iosys, mercari])
      expect(crawl_setting.crawl_statuses.pluck(:platform)).to contain_exactly("iosys", "mercari")
      expect(status.reload.last_succeeded_at).to be_present
    end
  end

  describe ".prune" do
    it "渡したサイト以外の行を消すこと" do
      described_class.prepare(crawl_setting:, platforms: [mercari])
      described_class.prune(crawl_setting:, platforms: [mercari])
      expect(crawl_setting.crawl_statuses.pluck(:platform)).to eq(["mercari"])
    end
  end

  describe ".track" do
    it "失敗しなかったら最終成功日時を記録し、ブロックの戻り値を返すこと" do
      expect(described_class.track(crawl_setting:, platform: "iosys") { :done }).to eq(:done)
      expect(status.last_succeeded_at).to be_present
    end

    it "検索URLの失敗があったら成功にしないこと" do
      described_class.track(crawl_setting:, platform: "iosys") do
        described_class.failed(crawl_setting:, platform: "iosys")
      end
      expect(status).to have_attributes(last_succeeded_at: nil, last_failed_at: be_present)
    end

    it "例外を記録して投げ直し、成功しても最後の失敗の時刻を消さないこと" do
      expect do
        described_class.track(crawl_setting:, platform: "iosys") { raise Timeout::Error, "execution expired" }
      end.to raise_error(Timeout::Error)
      failed_at = status.last_failed_at
      expect(failed_at).to be_present

      described_class.track(crawl_setting:, platform: "iosys") { nil }
      expect(status.reload).to have_attributes(last_succeeded_at: be_present, last_failed_at: failed_at)
    end
  end
end
