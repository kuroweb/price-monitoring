require "rails_helper"

RSpec.describe BackmarketMonitoring::WatchTarget do
  let(:seller_url) { "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc" }

  it "出品者ページの URL から # 以降を外し、モデルを小文字にそろえて重複を除くこと" do
    target = described_class.create!(name: "Likewize", seller_url: "#{seller_url}#model=999%20Mac%20Studio",
                                     models: ["Mac Studio", " mac  mini ", "MAC STUDIO", ""])

    expect(target.reload).to have_attributes(seller_url:, models: ["mac studio", "mac mini"], merchant_id: nil)
  end

  it "出品者ページ以外の URL、モデルの無い登録、\" を含むモデルを受け付けないこと" do
    expect(build(:backmarket_monitoring_watch_target,
                 seller_url: "https://www.backmarket.co.jp/ja-jp/p/mac/1")).not_to be_valid
    expect(build(:backmarket_monitoring_watch_target, models: [" "])).not_to be_valid
    expect(build(:backmarket_monitoring_watch_target, models: ['mac" OR merchant_id:1'])).not_to be_valid
    expect(build(:backmarket_monitoring_watch_target, models: ["mac\\"])).not_to be_valid
  end

  it "名前と、# 以降を除いた出品者ページの URL は255文字まで受け付けること" do
    longest_url = seller_url.sub("likewize-japan-k-k", "s" * 181)
    too_long_url = seller_url.sub("likewize-japan-k-k", "s" * 182)

    expect(longest_url.length).to eq(255)
    expect(build(:backmarket_monitoring_watch_target, name: "a" * 255)).to be_valid
    expect(build(:backmarket_monitoring_watch_target, seller_url: "#{longest_url}#model=999%20Mac")).to be_valid
    expect(build(:backmarket_monitoring_watch_target, name: "a" * 256)).not_to be_valid
    expect(build(:backmarket_monitoring_watch_target, seller_url: too_long_url)).not_to be_valid
  end

  it "取得間隔は既定で1時間とし、10分の倍数の選択肢だけを受け付けること" do
    expect(described_class.new.crawl_interval_minutes).to eq(60)
    expect(build(:backmarket_monitoring_watch_target, crawl_interval_minutes: 1440)).to be_valid
    [0, 15, 90, 1441].each do |minutes|
      expect(build(:backmarket_monitoring_watch_target, crawl_interval_minutes: minutes)).not_to be_valid
    end
  end

  it "出品者ページの URL を変えたら、読み直すために merchant_id を空にすること" do
    target = create(:backmarket_monitoring_watch_target, merchant_id: 14)
    target.update!(name: "renamed")
    expect(target.reload.merchant_id).to eq(14)

    target.update!(seller_url: "https://www.backmarket.co.jp/ja-jp/s/other/00000000-0000-0000-0000-000000000000")
    expect(target.reload.merchant_id).to be_nil
  end

  it "削除すると収集結果も消えること" do
    watch_result = create(:backmarket_monitoring_watch_result)

    watch_result.watch_target.destroy!

    expect(described_class.table_name).to eq("backmarket_monitoring_watch_targets")
    expect(BackmarketMonitoring::WatchResult).not_to exist
  end
end
