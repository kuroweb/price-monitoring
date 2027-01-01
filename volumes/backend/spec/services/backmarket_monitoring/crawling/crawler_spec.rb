require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Crawler do
  let(:client) { BackmarketMonitoring::Crawling::Client }
  let(:json) { Rails.root.join("spec/fixtures/files/backmarket_monitoring/search_response.json").read }
  let(:requests) { [] }

  before do
    allow(client).to receive(:fetch) do |**request|
      requests << request
      client::Response.new(status: 200, url: described_class::SEARCH_URL, body: json, cf_mitigated: nil)
    end
  end

  it "出品者とモデルで絞って検索 API に1回問い合わせ、出品を読むこと" do
    listings = described_class.call(merchant_id: 14, models: ["mac studio", "mac mini"])

    expect(listings.size).to eq(14)
    expect(requests.size).to eq(1)
    expect(requests.first).to include(url: described_class::SEARCH_URL, method: "POST",
                                      headers: described_class::HEADERS)
    params = URI.decode_www_form(JSON.parse(requests.first[:body]).dig("requests", 0, "params")).to_h
    expect(params).to eq("filters" => 'merchant_id:14 AND (model_clean:"mac studio" OR model_clean:"mac mini")',
                         "hitsPerPage" => "1000", "page" => "0")
  end
end
