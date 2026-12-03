require "rails_helper"

RSpec.describe ProductMonitoring::Notification::LowestPriceNotifier do
  let(:setting) { ProductMonitoring::Monitor.create!(name: "phone", enabled: true) }
  let(:webhook) { "https://discord.com/api/webhooks/123/token" }

  before { stub_const("ENV", ENV.to_hash.merge("PRODUCT_MONITORING_DISCORD_WEBHOOK_URL" => webhook)) }

  it "初回は通知せず、値下がりで通知し、同じ最安を再通知しない" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    result.update!(price: 90)
    described_class.call(monitor: setting)
    described_class.call(monitor: setting)
    expect(request).to have_been_requested.once
  end

  it "値上がりでは通知せず基準を更新し、更新後の基準から値下がりしたときに通知する" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    result.update!(price: 120)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    expect(setting.reload.last_lowest_signature).to eq("price:120")
    result.update!(price: 110)
    described_class.call(monitor: setting)
    expect(request).to have_been_requested.once
    expect(setting.reload.last_lowest_signature).to eq("price:110")
  end

  it "価格が下がらない最安値の出品の入れ替わりでは通知しない" do
    first = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    second = create(:product_monitoring_crawl_result, sold: false, price: 100)
    described_class.call(monitor: setting)
    first.update!(sold: true)
    described_class.call(monitor: setting)
    create(:product_monitoring_crawl_result, sold: false, price: 150)
    second.update!(price: 200)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    expect(setting.reload.last_lowest_signature).to eq("price:150")
  end

  [Digest::SHA256.hexdigest("legacy"), "empty"].each do |legacy|
    it "以前の形式の基準 #{legacy} は基準なしとして扱い、通知せず作り直す" do
      result = create(:product_monitoring_crawl_result, sold: false, price: 100)
      request = stub_request(:post, webhook).to_return(status: 204)
      setting.update!(last_lowest_signature: legacy)
      described_class.call(monitor: setting)
      expect(request).not_to have_been_requested
      expect(setting.reload.last_lowest_signature).to eq("price:100")
      result.update!(price: 90)
      described_class.call(monitor: setting)
      expect(request).to have_been_requested.once
    end
  end

  it "最安値通知が無効なモニターは通知せず、基準を更新して値下がりを記録すること" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    setting.update!(enabled: false)
    described_class.call(monitor: setting)
    result.update!(price: 90)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    expect(setting.reload.last_lowest_signature).to eq("price:90")
    expect(setting.lowest_price_drops.pluck(:previous_price, :price)).to eq([[100, 90]])
  end

  it "値下がりだけを記録し、初回・同じ価格・値上がりは記録しないこと" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    described_class.call(monitor: setting)
    result.update!(price: 120)
    described_class.call(monitor: setting)
    result.update!(price: 110)
    described_class.call(monitor: setting)
    expect(setting.lowest_price_drops.pluck(:previous_price, :price)).to eq([[120, 110]])
  end

  it "送信に失敗した値下がりは記録せず、再試行で送れたときに1件だけ記録すること" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    described_class.call(monitor: setting)
    result.update!(price: 90)
    stub_request(:post, webhook).to_return({ status: 500 }, { status: 204 })
    described_class.call(monitor: setting)
    expect(setting.lowest_price_drops).to be_empty
    described_class.call(monitor: setting)
    expect(setting.lowest_price_drops.pluck(:previous_price, :price)).to eq([[100, 90]])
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

  it "最安値の出品がなくなっても基準を残し、同じ価格で再び現れたときは通知しない" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    result.update!(sold: true)
    described_class.call(monitor: setting)
    expect(setting.reload.last_lowest_signature).to eq("price:100")
    result.update!(sold: false)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
  end

  it "最安値の出品がなくなったあと、前回より安い価格で現れたときに通知する" do
    result = create(:product_monitoring_crawl_result, sold: false, price: 100)
    request = stub_request(:post, webhook).to_return(status: 204)
    described_class.call(monitor: setting)
    result.update!(sold: true)
    described_class.call(monitor: setting)
    expect(request).not_to have_been_requested
    create(:product_monitoring_crawl_result, sold: false, price: 90)
    described_class.call(monitor: setting)
    expect(request).to have_been_requested.once
  end
end
