require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Crawler do
  let(:url) { "https://www.backmarket.co.jp/ja-jp/p/macbook/f50eb5c8-ec88-45ac-8e81-07ce06216a88" }
  let(:html) { Rails.root.join("spec/fixtures/files/backmarket_monitoring/in_stock.html").read }
  let(:client) { BackmarketMonitoring::Crawling::Client }

  before do
    allow(BackmarketMonitoring::Crawling::Proxy).to receive(:call).and_return({ server: "host1:8080" })
    allow(Kernel).to receive(:sleep)
  end

  def response(status:, url: self.url, body: html)
    client::Response.new(status:, url:, body:)
  end

  it "商品ページを取得して読み取ること" do
    allow(client).to receive(:get).and_return(response(status: 200))

    expect(described_class.call(url:)).to include(price: 100_000, stock_status: "in_stock")
    expect(client).to have_received(:get).with(url:, proxy: { server: "host1:8080" })
  end

  it "チャレンジや取得の失敗では、別のプロキシで取得し直すこと" do
    challenge = "https://www.backmarket.co.jp/testchallengepage?next=x"
    allow(client).to receive(:get).and_invoke(
      proc { response(status: 403, url: challenge) },
      proc { response(status: 200, url: challenge) },
      proc { raise client::RequestFailed },
      proc { response(status: 200) }
    )

    expect(described_class.call(url:)).to include(stock_status: "in_stock")
    expect(BackmarketMonitoring::Crawling::Proxy).to have_received(:call).exactly(4).times
  end

  it "取得し直しても止められたら失敗すること" do
    allow(client).to receive(:get).and_return(response(status: 403))

    expect { described_class.call(url:) }.to raise_error(described_class::Blocked)
    expect(client).to have_received(:get).exactly(described_class::FETCH_TRIES).times
  end

  it "Backmarket 以外の URL は取得しないこと" do
    allow(client).to receive(:get)

    ["http://www.backmarket.co.jp/ja-jp/p/x", "https://example.com/ja-jp/p/x", "https://u:p@www.backmarket.co.jp/x"]
      .each { |other| expect { described_class.call(url: other) }.to raise_error(ArgumentError) }
    expect(client).not_to have_received(:get)
  end
end
