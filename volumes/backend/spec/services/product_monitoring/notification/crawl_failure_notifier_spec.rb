require "rails_helper"

RSpec.describe ProductMonitoring::Notification::CrawlFailureNotifier do
  let(:webhook) { ProductMonitoring::Notification::DiscordWebhook }
  let(:now) { Time.zone.parse("2026-12-03 12:00") }
  let(:crawl_setting) { create(:product_monitoring_crawl_setting, name: "iPhone", updated_at: now - 1.day) }
  let!(:status) do
    create(:product_monitoring_crawl_status, crawl_setting:, platform: "mercari", created_at: now - 1.day,
                                             last_succeeded_at: now - 2.hours, last_failed_at: now - 1.minute,
                                             last_error: "RuntimeError: Search page has no extractable listings")
  end

  before do
    allow(webhook).to receive_messages(configured?: true, post: true)
  end

  it "止まったサイトを1回だけ通知すること" do
    2.times { described_class.call(now:) }
    expect(webhook).to have_received(:post).once.with(<<~TEXT.chomp)
      【商品モニタリング】取得に失敗し続けています: iPhone（メルカリ）
      最終成功: 2026-12-03 10:00
      直近のエラー: 2026-12-03 11:59 RuntimeError: Search page has no extractable listings
    TEXT
    expect(status.reload.failure_notified_at).to eq(now)
  end

  it "通知したサイトが成功したら、復旧を1回だけ通知すること" do
    status.update!(failure_notified_at: now - 1.hour, last_succeeded_at: now)
    2.times { described_class.call(now:) }
    expect(webhook).to have_received(:post).once
                                           .with("【商品モニタリング】取得が復旧しました: iPhone（メルカリ）\n最終成功: 2026-12-03 12:00")
    expect(status.reload.failure_notified_at).to be_nil
  end

  it "送信に失敗したら記録を変えず、次の評価で送り直すこと" do
    allow(webhook).to receive(:post).and_return(false, true)
    2.times { described_class.call(now:) }
    expect(webhook).to have_received(:post).twice
    expect(status.reload.failure_notified_at).to eq(now)
  end

  it "無効にしていた設定を有効に戻したら、有効にした後の失敗を待って通知すること" do
    status.update!(last_failed_at: now - 90.minutes)
    crawl_setting.update!(enabled: true, updated_at: now - 5.minutes)
    described_class.call(now:)
    expect(webhook).not_to have_received(:post)

    status.update!(last_failed_at: now - 1.minute)
    described_class.call(now: now + 1.hour)
    expect(webhook).to have_received(:post).once
  end

  it "しきい値に届いていない、無効な設定、送信先が未設定のときは送らないこと" do
    described_class.call(now: now - 1.hour - 1.minute)
    crawl_setting.update!(enabled: false, updated_at: now - 1.day)
    described_class.call(now:)
    crawl_setting.update!(enabled: true, updated_at: now - 1.day)
    allow(webhook).to receive(:configured?).and_return(false)
    described_class.call(now:)
    expect(webhook).not_to have_received(:post)
  end
end
