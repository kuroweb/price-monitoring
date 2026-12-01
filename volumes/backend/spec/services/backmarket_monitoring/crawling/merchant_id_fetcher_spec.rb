require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::MerchantIdFetcher do
  let(:client) { BackmarketMonitoring::Crawling::Client }
  let(:seller_url) { "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc" }

  def respond_with(body)
    allow(client).to receive(:fetch).with(url: seller_url).and_return(client::Response.new(status: 200,
                                                                                           url: seller_url, body:))
  end

  it "出品者ページの埋め込みデータから merchant_id を読むこと" do
    respond_with('<script id="__NUXT_DATA__">[{"complexFilter":3},"x","y","merchant_id:14"]</script>')

    expect(described_class.call(seller_url:)).to eq(14)
  end

  it "merchant_id が無いページでは失敗すること" do
    respond_with("<html></html>")

    expect { described_class.call(seller_url:) }.to raise_error(described_class::NotFound)
  end
end
