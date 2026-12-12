require "rails_helper"

RSpec.describe ProductMonitoring::CrawlSetting::Writer do
  let(:setting) { ProductMonitoring::CrawlSetting.new }

  def write(**params)
    described_class.call(crawl_setting: setting, params: { name: "phone", **params })
  end

  it "語句と検索結果URLを正規化し、有効状態を真偽値にして保存すること" do
    write(required_keywords: [" phone ", "phone", ""], search_urls: [" https://iosys.co.jp/items?q=x ", ""],
          enabled: "true")
    expect(setting.reload).to have_attributes(required_keywords: ["phone"], search_urls: ["https://iosys.co.jp/items?q=x"],
                                              enabled: true)
  end

  it "不正な行、真偽値、重複、過大な設定を拒否すること" do
    url = "https://iosys.co.jp/items?q=x"
    [
      { search_urls: [{ url: }] },
      { search_urls: Array.new(6) { |i| "https://iosys.co.jp/items?q=#{i}" } },
      { search_urls: [url] * 2 },
      { search_urls: [url], enabled: "maybe" },
      { search_urls: [url], required_keywords: ["x"] * 51 },
      { search_urls: [url], required_keywords_text: ["x"] },
      { search_urls: [url], negative_keywords_text: "あ" * 21_846 },
      { search_urls: [url], min_price: 1.5 },
      { search_urls: [url], crawl_interval_minutes: 0 },
      { search_urls: [url], crawl_interval_minutes: 15 },
      { search_urls: [url], crawl_interval_minutes: 70 },
      { search_urls: [url], crawl_interval_minutes: 1450 },
      { search_urls: [url], crawl_interval_minutes: "60分" }
    ].each do |params|
      expect { write(**params) }.to raise_error(ArgumentError)
    end
    expect(setting).not_to be_persisted
  end

  it "名前と、検索ワードとサイトまたは検索結果URLを必須にすること" do
    expect { write(name: "", search_urls: ["https://iosys.co.jp/items?q=x"]) }.to raise_error(ArgumentError, /名前/)
    expect { write }.to raise_error(ArgumentError, /1件以上/)
  end

  it "取得間隔を選択肢の分数で保存し、省略したら10分にすること" do
    url = "https://iosys.co.jp/items?q=x"
    write(search_urls: [url], crawl_interval_minutes: "20")
    expect(setting.reload.crawl_interval_minutes).to eq(20)

    write(search_urls: [url])
    expect(setting.reload.crawl_interval_minutes).to eq(10)
  end

  it "設定から外したサイトの取得の状況を消すこと" do
    write(search_urls: ["https://iosys.co.jp/items?q=x", "https://jp.mercari.com/search?keyword=x"])
    %w[iosys mercari].each { |platform| create(:product_monitoring_crawl_status, crawl_setting: setting, platform:) }

    write(search_urls: ["https://jp.mercari.com/search?keyword=x"])

    expect(setting.crawl_statuses.pluck(:platform)).to eq(["mercari"])
  end
end
