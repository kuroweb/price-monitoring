require "rails_helper"

RSpec.describe ProductMonitoring::CrawlStatus::StallPolicy do
  let(:now) { Time.zone.parse("2026-12-03 12:00") }
  let(:crawl_setting) do
    create(:product_monitoring_crawl_setting, crawl_interval_minutes: 10, updated_at: now - 2.days)
  end

  def status(**attributes)
    build(:product_monitoring_crawl_status, crawl_setting:, created_at: now - 1.day, **attributes)
  end

  describe ".threshold" do
    it "取得間隔の3倍とし、1時間を下回らないこと" do
      expect(described_class.threshold(crawl_setting)).to eq(1.hour)
      crawl_setting.crawl_interval_minutes = 60
      expect(described_class.threshold(crawl_setting)).to eq(3.hours)
    end
  end

  describe ".failing?" do
    it "最後の成功より後に失敗していれば失敗中とすること" do
      expect(described_class.failing?(status)).to be(false)
      expect(described_class.failing?(status(last_failed_at: now))).to be(true)
      expect(described_class.failing?(status(last_succeeded_at: now - 1.minute, last_failed_at: now))).to be(true)
      expect(described_class.failing?(status(last_succeeded_at: now, last_failed_at: now - 1.minute))).to be(false)
    end
  end

  describe ".stalled?" do
    it "失敗中のまま、最後の成功からしきい値が経ったら止まっているとすること" do
      expect(described_class.stalled?(status(last_succeeded_at: now - 59.minutes, last_failed_at: now),
                                      now:)).to be(false)
      expect(described_class.stalled?(status(last_succeeded_at: now - 1.hour, last_failed_at: now), now:)).to be(true)
    end

    it "成功していなければ行を作った時刻から数えること" do
      expect(described_class.stalled?(status(last_failed_at: now), now:)).to be(true)
      expect(described_class.stalled?(status(last_failed_at: now, created_at: now - 30.minutes), now:)).to be(false)
    end

    it "収集設定を保存した後は、保存した後の失敗だけを見て、保存した時刻から数え直すこと" do
      crawl_setting.update!(enabled: false, updated_at: now - 1.day)
      crawl_setting.update!(enabled: true, updated_at: now - 10.minutes)
      old_failure = status(last_succeeded_at: now - 2.days, last_failed_at: now - 1.day)
      new_failure = status(last_succeeded_at: now - 2.days, last_failed_at: now - 1.minute)
      expect(described_class.stalled?(old_failure, now:)).to be(false)
      expect(described_class.stalled?(new_failure, now:)).to be(false)
      expect(described_class.stalled?(new_failure, now: now + 50.minutes)).to be(true)
    end

    it "失敗中でない、または無効な設定は止まっているとしないこと" do
      expect(described_class.stalled?(status(last_succeeded_at: now - 1.day), now:)).to be(false)
      crawl_setting.enabled = false
      expect(described_class.stalled?(status(last_failed_at: now), now:)).to be(false)
    end
  end
end
