require "rails_helper"

RSpec.describe BackmarketMonitoring::WatchTarget::Writer do
  let(:seller_url) { "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc" }
  let(:longest_url) { seller_url.sub("likewize-japan-k-k", "s" * 181) }

  def register(**params)
    described_class.call(watch_target: BackmarketMonitoring::WatchTarget.new,
                         params: { name: "Likewize", seller_url:, models: ["mac studio"], **params })
  end

  def update(watch_target, **params)
    described_class.call(watch_target:, params:)
  end

  it "出品者ページの URL から ? と # 以降を外し、モデルを小文字にそろえて重複を除いて保存すること" do
    target = register(seller_url: " #{seller_url}?page=1#model=999%20Mac%20Studio ",
                      models: ["Mac Studio", " mac  mini ", "MAC STUDIO", ""])

    expect(target.reload).to have_attributes(seller_url:, models: ["mac studio", "mac mini"], merchant_id: nil)
  end

  it "有効と取得間隔を省略した登録は、既定の値で保存すること" do
    expect(register.reload).to have_attributes(enabled: true, crawl_interval_minutes: 60)
  end

  it "上限ちょうどの入力を受け付けること" do
    models = Array.new(20) { |index| "m#{index}".ljust(100, "x") }
    target = register(name: "a" * 255, seller_url: "#{longest_url}#model=999%20Mac",
                      models: models + [models.first.upcase], crawl_interval_minutes: 1440)

    expect(longest_url.length).to eq(255)
    expect(target.reload).to have_attributes(name: "a" * 255, seller_url: longest_url, models:,
                                             crawl_interval_minutes: 1440)
  end

  it "不正な入力は、項目ごとの理由の文で断り、保存しないこと" do
    name_message = "名前は1〜255文字で入力してください"
    url_message = "出品者ページの URL は https://www.backmarket.co.jp/ja-jp/s/<出品者>/<ID> の形式で入力してください"
    models_message = "モデルは1〜20件で入力してください"
    model_message = "モデルは各100文字以内で、「\"」と「\\」を使わずに入力してください"
    interval_message = "取得間隔は10・20・30・40・50・60・120・180・240・360・480・720・1440分のいずれかで指定してください"
    [
      [{ name: nil }, name_message], [{ name: " 　" }, name_message], [{ name: "a" * 256 }, name_message],
      [{ seller_url: nil }, url_message],
      [{ seller_url: "https://www.backmarket.co.jp/ja-jp/p/mac/1" }, url_message],
      [{ seller_url: longest_url.sub("/s/s", "/s/ss") }, "出品者ページの URL は255文字以内で入力してください"],
      [{ models: [" "] }, models_message], [{ models: Array.new(21) { |index| "m#{index}" } }, models_message],
      [{ models: ["a" * 101] }, model_message], [{ models: ['mac" OR merchant_id:1'] }, model_message],
      [{ models: ["mac\\"] }, model_message],
      [{ enabled: nil }, "有効状態はtrueまたはfalseで指定してください"],
      [{ crawl_interval_minutes: 0 }, interval_message], [{ crawl_interval_minutes: 15 }, interval_message],
      [{ crawl_interval_minutes: 1441 }, interval_message]
    ].each do |params, message|
      expect { register(**params) }.to raise_error(ArgumentError, message)
    end
    expect(BackmarketMonitoring::WatchTarget).not_to exist
  end

  it "更新で省略した項目は変えないこと" do
    target = create(:backmarket_monitoring_watch_target, enabled: false, crawl_interval_minutes: 120)

    update(target, name: "renamed")

    expect(target.reload).to have_attributes(name: "renamed", seller_url:, merchant_id: 14,
                                             models: ["mac studio", "mac mini"], enabled: false,
                                             crawl_interval_minutes: 120)
  end

  it "出品者ページの URL を変えたときだけ、読み直すために merchant_id を空にすること" do
    target = create(:backmarket_monitoring_watch_target, merchant_id: 14)
    update(target, seller_url: "#{seller_url}#model=999%20Mac")
    expect(target.reload.merchant_id).to eq(14)

    update(target, seller_url: "https://www.backmarket.co.jp/ja-jp/s/other/00000000-0000-0000-0000-000000000000")
    expect(target.reload.merchant_id).to be_nil
  end
end
