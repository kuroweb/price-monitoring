require "rails_helper"

RSpec.describe BackmarketMonitoring::Notification::ChangeNotifier do
  let(:watch_target) { create(:backmarket_monitoring_watch_target) }
  let(:webhook) { BackmarketMonitoring::Notification::DiscordWebhook }

  before { allow(webhook).to receive(:post) }

  def result(**attributes)
    create(:backmarket_monitoring_watch_result, watch_target:, listing_id: 1, **attributes)
  end

  it "値下がりを、前回の価格と商品ページの URL を付けて通知すること" do
    previous = result(price: 200_000, crawled_at: 2.hours.ago)
    current = result(price: 190_000)

    described_class.call(watch_result: current, previous_result: previous)

    expect(webhook).to have_received(:post).with(
      a_string_including("検知理由: 値下がり", "監視対象: Likewize Mac", "価格: ¥190,000（前回 ¥200,000）",
                         "グレード: Aグレード", "URL: #{current.product_url}")
    )
  end

  it "前回無かった出品と、在庫0から戻った出品を入荷として通知すること" do
    described_class.call(watch_result: result, previous_result: nil)
    sold_out = result(stock: 0, crawled_at: 3.hours.ago)
    described_class.call(watch_result: result(stock: 2), previous_result: sold_out)

    expect(webhook).to have_received(:post).with(a_string_including("検知理由: 入荷", "価格: ¥190,000\n")).twice
  end

  it "在庫0から前回より安く戻った出品は、値下がりでなく入荷だけで通知すること" do
    sold_out = result(price: 200_000, stock: 0, crawled_at: 3.hours.ago)

    described_class.call(watch_result: result(price: 190_000), previous_result: sold_out)

    expect(webhook).to have_received(:post).with(a_string_including("検知理由: 入荷\n")).once
  end

  it "値上がり・在庫数だけの変化・売り切れは通知しないこと" do
    previous = result(crawled_at: 2.hours.ago)
    described_class.call(watch_result: result(price: 200_000), previous_result: previous)
    described_class.call(watch_result: result(stock: 1), previous_result: previous)
    described_class.call(watch_result: result(stock: 0), previous_result: previous)

    expect(webhook).not_to have_received(:post)
  end

  it "直近1日に同じ値を保存していれば通知しないが、それより前なら通知すること" do
    result(crawled_at: 3.hours.ago)
    previous = result(price: 200_000, crawled_at: 2.hours.ago)
    current = result
    described_class.call(watch_result: current, previous_result: previous)
    expect(webhook).not_to have_received(:post)

    BackmarketMonitoring::WatchResult.where(crawled_at: ...1.hour.ago).update_all(crawled_at: 2.days.ago) # rubocop:disable Rails/SkipsModelValidations
    described_class.call(watch_result: current, previous_result: previous.reload)
    expect(webhook).to have_received(:post).once
  end
end
