require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::SyncJob do
  let(:syncer) { BackmarketMonitoring::Crawling::Syncer }
  let(:watch_target) { create(:backmarket_monitoring_watch_target) }

  before { allow(syncer).to receive(:call) }

  it "収集設定を同期すること" do
    described_class.new.perform(watch_target.id)

    expect(syncer).to have_received(:call).with(watch_target:)
  end

  it "削除された収集設定はスキップすること" do
    id = watch_target.id
    watch_target.destroy!

    described_class.new.perform(id)

    expect(syncer).not_to have_received(:call)
  end

  it "Cloudflare のチャレンジで失敗したら、再試行しないこと" do
    error = BackmarketMonitoring::Crawling::Client::Challenged.new

    expect(described_class.sidekiq_retry_in_block.call(0, error)).to eq(:kill)
  end

  it "ほかの失敗では、既定の間隔で3回まで再試行すること" do
    client = BackmarketMonitoring::Crawling::Client
    errors = [client::Blocked.new, client::RequestFailed.new, Timeout::Error.new]

    expect(errors.map { described_class.sidekiq_retry_in_block.call(0, it) }).to all(be_nil)
    expect(described_class.get_sidekiq_options["retry"]).to eq(3)
  end
end
