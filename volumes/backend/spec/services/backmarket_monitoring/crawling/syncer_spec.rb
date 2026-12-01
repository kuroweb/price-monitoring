require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Syncer do
  let(:watch_target) { create(:backmarket_monitoring_watch_target) }
  let(:crawler) { BackmarketMonitoring::Crawling::Crawler }
  let(:notifier) { BackmarketMonitoring::Notification::ChangeNotifier }
  let(:listings) do
    BackmarketMonitoring::Crawling::Parser.call(
      json: Rails.root.join("spec/fixtures/files/backmarket_monitoring/search_response.json").read
    )
  end

  before do
    allow(crawler).to receive(:call).and_return(listings)
    allow(notifier).to receive(:call)
  end

  def latest(listing_id)
    watch_target.watch_results.where(listing_id:).order(:id).last
  end

  it "初回は出品ごとに保存し、通知しないこと" do
    described_class.call(watch_target:)

    expect(crawler).to have_received(:call).with(merchant_id: 14, models: ["mac studio", "mac mini"])
    expect(watch_target.watch_results.count).to eq(14)
    expect(notifier).not_to have_received(:call)
  end

  it "値が変わった出品だけを保存して通知に渡し、同じ値の出品は保存しないこと" do
    described_class.call(watch_target:)
    previous = latest(339_270)
    listings.find { it[:listing_id] == 339_270 }[:price] = 180_000

    expect { described_class.call(watch_target:) }.to change(BackmarketMonitoring::WatchResult, :count).by(1)
    expect(latest(339_270).price).to eq(180_000)
    expect(notifier).to have_received(:call).once.with(watch_result: latest(339_270), previous_result: previous)
  end

  it "消えた出品は在庫0で残して通知せず、また現れたら入荷として通知に渡すこと" do
    described_class.call(watch_target:)
    gone = listings.find { it[:listing_id] == 340_905 }
    listings.delete(gone)

    described_class.call(watch_target:)
    expect(latest(340_905)).to have_attributes(stock: 0, price: 300_000)
    expect(notifier).not_to have_received(:call)

    listings << gone
    described_class.call(watch_target:)
    expect(latest(340_905).stock).to eq(1)
    expect(notifier).to have_received(:call).with(watch_result: latest(340_905),
                                                  previous_result: an_object_having_attributes(stock: 0))
  end

  it "0件のときは売り切れ扱いにせず、ログに残すこと" do
    described_class.call(watch_target:)
    allow(crawler).to receive(:call).and_return([])
    allow(Rails.logger).to receive(:warn)

    expect { described_class.call(watch_target:) }.not_to change(BackmarketMonitoring::WatchResult, :count)
    expect(Rails.logger).to have_received(:warn).with(/Watch target #{watch_target.id} returned no listings/)
  end

  it "merchant_id が無ければ出品者ページから読んで保存し、無効な監視対象は取得しないこと" do
    watch_target.update!(merchant_id: nil)
    allow(BackmarketMonitoring::Crawling::MerchantIdFetcher).to receive(:call)
      .with(seller_url: watch_target.seller_url).and_return(14)

    described_class.call(watch_target:)
    expect(watch_target.reload.merchant_id).to eq(14)

    watch_target.update!(enabled: false)
    described_class.call(watch_target:)
    expect(crawler).to have_received(:call).once
  end
end
