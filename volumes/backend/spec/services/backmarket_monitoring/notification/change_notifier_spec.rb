require "rails_helper"

RSpec.describe BackmarketMonitoring::Notification::ChangeNotifier do
  let(:watch_target) { create(:backmarket_monitoring_watch_target) }
  let(:webhook) { BackmarketMonitoring::Notification::DiscordWebhook }

  before { allow(webhook).to receive(:post) }

  def result(*traits, **attributes)
    create(:backmarket_monitoring_watch_result, *traits, watch_target:, **attributes)
  end

  it "値下がりを、監視対象の URL を付けて通知すること" do
    previous = result(price: 120_000, crawled_at: 2.hours.ago)
    current = result(price: 100_000)

    described_class.call(watch_result: current, previous_result: previous)

    expect(webhook).to have_received(:post).with(
      a_string_including("検知理由: 値下がり", "価格: ¥100000", "在庫状態: in_stock", "URL: #{watch_target.url}")
    )
  end

  it "在庫復活を通知すること" do
    previous = result(:out_of_stock, crawled_at: 2.hours.ago)

    described_class.call(watch_result: result, previous_result: previous)

    expect(webhook).to have_received(:post).with(a_string_including("検知理由: 在庫復活"))
  end

  it "値上がり・在庫切れ・初回の取得は通知しないこと" do
    described_class.call(watch_result: result(price: 110_000), previous_result: result(crawled_at: 2.hours.ago))
    described_class.call(watch_result: result(:out_of_stock), previous_result: result(crawled_at: 2.hours.ago))
    described_class.call(watch_result: result, previous_result: nil)

    expect(webhook).not_to have_received(:post)
  end

  it "直近1日に同じ値を保存していれば通知しないが、それより前なら通知すること" do
    result(crawled_at: 3.hours.ago)
    previous = result(price: 120_000, crawled_at: 2.hours.ago)
    described_class.call(watch_result: result, previous_result: previous)
    expect(webhook).not_to have_received(:post)

    BackmarketMonitoring::WatchResult.where(crawled_at: ...1.hour.ago).update_all(crawled_at: 2.days.ago) # rubocop:disable Rails/SkipsModelValidations
    described_class.call(watch_result: watch_target.watch_results.order(:id).last, previous_result: previous.reload)
    expect(webhook).to have_received(:post).once
  end
end
