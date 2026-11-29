require "rails_helper"

RSpec.describe ProductMonitoring::Notification::LowestPriceNotifier do
  let(:setting) { ProductMonitoring::Monitor.create!(name: "phone", enabled: true) }
  let(:webhook) { "https://discord.com/api/webhooks/123/token" }

  before { stub_const("ENV", ENV.to_hash.merge("PRODUCT_MONITORING_DISCORD_WEBHOOK_URL" => webhook)) }

  it "初回は通知せず、変化時に通知し、同じ最安を再通知しない" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    result.update!(price: 90)
    described_class.call(monitor: setting)
    described_class.call(monitor: setting)
    expect(request).to have_been_requested.once
  end

  it "無効なモニタリングは最安の変化を通知せず基準も更新しない" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    setting.update!(enabled: false)
    result.update!(price: 90)
    expect { described_class.call(monitor: setting) }.not_to(change { setting.reload.last_lowest_signature })
    expect(request).not_to have_been_requested
  end

  it "送信失敗では基準を更新せず次回再試行する" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    described_class.call(monitor: setting)
    old_signature = setting.reload.last_lowest_signature
    result.update!(price: 90)
    request = stub_request(:post, webhook).to_return({ status: 500 }, { status: 204 })
    described_class.call(monitor: setting)
    expect(setting.reload.last_lowest_signature).to eq(old_signature)
    described_class.call(monitor: setting)
    expect(request).to have_been_requested.twice
    expect(setting.reload.last_lowest_signature).not_to eq(old_signature)
  end

  it "Webhook未設定時は基準を更新し、設定後に過去の変化を通知しない" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    stub_const("ENV", ENV.to_hash.merge("PRODUCT_MONITORING_DISCORD_WEBHOOK_URL" => ""))
    described_class.call(monitor: setting)
    original_signature = setting.reload.last_lowest_signature
    result.update!(price: 90)
    described_class.call(monitor: setting)
    expect(setting.reload.last_lowest_signature).not_to eq(original_signature)
    stub_const("ENV", ENV.to_hash.merge("PRODUCT_MONITORING_DISCORD_WEBHOOK_URL" => webhook))
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    result.update!(price: 80)
    described_class.call(monitor: setting)
    expect(request).to have_been_requested.once
  end

  it "最安消失時は通知せず、再出現時に通知する" do
    result = create(:product_monitoring_crawl_result, sold: false)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    result.update!(sold: true)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    result.update!(sold: false)
    described_class.call(monitor: setting)
    expect(request).to have_been_requested.once
  end
end
