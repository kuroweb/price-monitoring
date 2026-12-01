require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Parser do
  let(:json) { Rails.root.join("spec/fixtures/files/backmarket_monitoring/search_response.json").read }

  it "検索 API の応答から、出品ごとに商品名・構成・グレード・価格・在庫・商品ページを読むこと" do
    listings = described_class.call(json:)

    expect(listings.size).to eq(14)
    expect(listings.find { it[:listing_id] == 339_270 }).to match(
      listing_id: 339_270,
      name: "Mac Studio (M1 series)",
      description: "Apple M1 Max 10-コア - 24-コア GPU • 1000 GB • RAM 32GB",
      grade: "Aグレード",
      price: 190_000,
      stock: 4,
      product_url: a_string_starting_with("https://www.backmarket.co.jp/ja-jp/p/")
    )
    expect(listings.pluck(:grade)).to include("Bグレード")
  end

  it "結果が無い、件数より少ない、出品の必須項目が欠けた応答では失敗すること" do
    data = JSON.parse(json)
    truncated = data.deep_dup.tap { it["results"][0]["hits"].pop }
    no_price = data.deep_dup.tap { it["results"][0]["hits"][0]["price"] = nil }
    no_listing = data.deep_dup.tap { it["results"][0]["hits"][0].delete("listingID") }

    ["{}", "invalid", truncated.to_json, no_price.to_json, no_listing.to_json].each do |body|
      expect { described_class.call(json: body) }.to raise_error(described_class::Unparsable)
    end
  end
end
