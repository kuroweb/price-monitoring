require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Syncer do
  let(:watch_target) { create(:backmarket_monitoring_watch_target) }
  let(:notifier) { BackmarketMonitoring::Notification::ChangeNotifier }
  let(:crawled) do
    { name: "MacBook Air", price: 100_000, condition: "Aグレード", memory: "16 GB", storage: "256 GB",
      cpu: "Apple M2 8-コア", stock_status: "in_stock" }
  end

  before do
    allow(BackmarketMonitoring::Crawling::Crawler).to receive(:call).and_return(crawled)
    allow(notifier).to receive(:call)
  end

  it "取得結果を保存し、前回の取得結果と合わせて通知に渡すこと" do
    previous = create(:backmarket_monitoring_watch_result, :out_of_stock, watch_target:, crawled_at: 1.hour.ago)

    described_class.call(watch_target:)

    saved = watch_target.watch_results.order(:crawled_at).last
    expect(saved).to have_attributes(crawled.merge(crawled_at: be_within(1.minute).of(Time.current)))
    expect(BackmarketMonitoring::Crawling::Crawler).to have_received(:call).with(url: watch_target.url)
    expect(notifier).to have_received(:call).with(watch_result: saved, previous_result: previous)
  end

  it "前回と同じ値なら保存も通知もしないこと" do
    create(:backmarket_monitoring_watch_result, watch_target:, crawled_at: 1.hour.ago)

    expect { described_class.call(watch_target:) }.not_to change(BackmarketMonitoring::WatchResult, :count)
    expect(notifier).not_to have_received(:call)
  end

  it "無効な監視対象は取得しないこと" do
    watch_target.update!(enabled: false)

    described_class.call(watch_target:)

    expect(BackmarketMonitoring::Crawling::Crawler).not_to have_received(:call)
  end

  it "在庫ありなのにスペックが読めなければ保存せずに失敗すること" do
    crawled[:cpu] = nil

    expect { described_class.call(watch_target:) }.to raise_error(ActiveRecord::RecordInvalid)
    expect(notifier).not_to have_received(:call)
  end
end
