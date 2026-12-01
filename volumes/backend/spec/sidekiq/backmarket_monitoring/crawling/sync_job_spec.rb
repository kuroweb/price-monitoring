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
end
