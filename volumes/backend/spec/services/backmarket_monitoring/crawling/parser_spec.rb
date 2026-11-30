require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Parser do
  def fixture(name)
    Rails.root.join("spec/fixtures/files/backmarket_monitoring/#{name}.html").read
  end

  it "在庫ありの商品ページから、名前・価格・グレード・スペックを読むこと" do
    expect(described_class.call(html: fixture("in_stock"))).to eq(
      name: "MacBook Neo 13 インチ (2026) - Apple A18 Pro 6-コア と 5-コア GPU - 8GB RAM - SSD 256GB - " \
            "標準ディスプレイ - US配列キーボード",
      price: 100_000,
      condition: "Aグレード",
      memory: "8 GB",
      storage: "256 GB",
      cpu: "Apple A18 Pro 6-コア",
      stock_status: "in_stock"
    )
  end

  it "在庫切れの商品ページは、名前と在庫状態だけを読むこと" do
    expect(described_class.call(html: fixture("out_of_stock"))).to eq(
      name: "MacBook Air 13 インチ (2022) - Apple M2 8-コア と 8-コア GPU - 16GB RAM - SSD 256GB - " \
            "標準ディスプレイ - JIS配列キーボード",
      price: nil,
      condition: nil,
      memory: nil,
      storage: nil,
      cpu: nil,
      stock_status: "out_of_stock"
    )
  end

  it "商品の情報も在庫切れの表示も無いページでは失敗すること" do
    html = '<script type="application/ld+json">invalid</script><h1>しばらくお待ちください...</h1>'

    expect { described_class.call(html:) }.to raise_error(described_class::Unparsable)
  end

  it "在庫ありでもスペックが無ければ空にし、保存時の検証で止めること" do
    html = '<script type="application/ld+json">{"@type":"Product","name":"MacBook",' \
           '"offers":{"price":"1000.00","availability":"http://schema.org/InStock"}}</script>'

    expect(described_class.call(html:)).to include(price: 1000, memory: nil, condition: nil, stock_status: "in_stock")
  end

  it "在庫ありで価格が無ければ 0 円にせず空にし、保存時の検証で止めること" do
    html = '<script type="application/ld+json">{"@type":"Product","name":"MacBook",' \
           '"offers":{"availability":"http://schema.org/InStock"}}</script>'

    expect(described_class.call(html:)).to include(price: nil, stock_status: "in_stock")
    expect(build(:backmarket_monitoring_watch_result, price: described_class.call(html:)[:price])).not_to be_valid
  end
end
