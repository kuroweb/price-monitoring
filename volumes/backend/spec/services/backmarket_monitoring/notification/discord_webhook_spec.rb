require "rails_helper"

RSpec.describe BackmarketMonitoring::Notification::DiscordWebhook do
  let(:webhook) { "https://discord.com/api/webhooks/123/token" }

  before { stub_const("ENV", ENV.to_hash.merge("BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL" => webhook)) }

  it "Discord の Webhook 以外の送信先には送らないこと" do
    ["https://example.com/api/webhooks/1", "http://discord.com/api/webhooks/1", ""].each do |url|
      stub_const("ENV", ENV.to_hash.merge("BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL" => url))
      expect(described_class.post("text")).to be(false)
    end
    expect(a_request(:any, /.*/)).not_to have_been_made
  end

  it "本文を2000文字までに切り詰め、メンションを無効にして送信すること" do
    request = stub_request(:post, webhook).with do |req|
      body = JSON.parse(req.body)
      body.fetch("content").length == 2000 && body.fetch("allowed_mentions") == { "parse" => [] }
    end.to_return(status: 204)

    expect(described_class.post("a" * 3000)).to be(true)
    expect(request).to have_been_requested.once
  end

  it "送信に失敗したら false を返すこと" do
    stub_request(:post, webhook).to_return(status: 500)
    expect(described_class.post("text")).to be(false)
    stub_request(:post, webhook).to_timeout
    expect(described_class.post("text")).to be(false)
  end
end
