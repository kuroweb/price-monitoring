require "rails_helper"

RSpec.describe "Backmarket モニタリングの収集設定", type: :request do
  let(:path) { "/api/v1/backmarket_monitoring/watch_targets" }
  let(:seller_url) { "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc" }

  it "出品者ページとモデルの収集設定を登録・一覧・更新・削除すること" do
    post path, params: { name: "Likewize", seller_url:, models: ["Mac Studio"], enabled: true }, as: :json
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include("seller_url" => seller_url, "models" => ["mac studio"],
                                            "merchant_id" => nil, "crawl_interval_minutes" => 10,
                                            "crawl_enqueued_at" => nil)
    id = response.parsed_body.fetch("id")
    later = create(:backmarket_monitoring_watch_target)

    get path
    expect(response.parsed_body.fetch("watch_targets").pluck("id")).to eq([later.id, id])

    params = { name: "Likewize Mac", seller_url:, models: ["Mac Studio", "Mac mini"], enabled: false,
               crawl_interval_minutes: 60 }
    put "#{path}/#{id}", params:, as: :json
    expect(response.parsed_body).to include("name" => "Likewize Mac", "models" => ["mac studio", "mac mini"],
                                            "enabled" => false, "crawl_interval_minutes" => 60)

    create(:backmarket_monitoring_watch_result, watch_target_id: id)
    delete "#{path}/#{id}"
    expect(response).to have_http_status(:ok)
    expect(BackmarketMonitoring::WatchTarget.pluck(:id)).to eq([later.id])
  end

  it "出品者ページ以外の URL・モデルの無い登録・選択肢に無い取得間隔は 400、無い収集設定は 404 を返すこと" do
    post path, params: { name: "x", seller_url: "https://www.backmarket.co.jp/ja-jp/p/mac/1", models: ["mac"] },
               as: :json
    expect(response).to have_http_status(:bad_request)
    post path, params: { name: "x", seller_url:, models: [] }, as: :json
    expect(response).to have_http_status(:bad_request)
    post path, params: { name: "x", seller_url:, models: ["mac"], crawl_interval_minutes: 15 }, as: :json
    expect(response).to have_http_status(:bad_request)
    delete "#{path}/0"
    expect(response).to have_http_status(:not_found)
  end
end
