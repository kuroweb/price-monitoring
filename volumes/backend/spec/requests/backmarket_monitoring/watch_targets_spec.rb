require "rails_helper"

RSpec.describe "Backmarket モニタリングの監視対象", type: :request do
  let(:path) { "/api/v1/backmarket_monitoring/watch_targets" }
  let(:url) { "https://www.backmarket.co.jp/ja-jp/p/macbook-air/f50eb5c8-ec88-45ac-8e81-07ce06216a88" }

  it "監視対象を登録・一覧・更新・削除すること" do
    post path, params: { name: "MacBook Air", url:, enabled: true }, as: :json
    expect(response).to have_http_status(:ok)
    id = response.parsed_body.fetch("id")
    later = create(:backmarket_monitoring_watch_target)

    get path
    expect(response.parsed_body.fetch("watch_targets").pluck("id")).to eq([later.id, id])

    put "#{path}/#{id}", params: { name: "MacBook Air M2", url:, enabled: false }, as: :json
    expect(response.parsed_body).to include("name" => "MacBook Air M2", "enabled" => false)

    create(:backmarket_monitoring_watch_result, watch_target_id: id)
    delete "#{path}/#{id}"
    expect(response).to have_http_status(:ok)
    expect(BackmarketMonitoring::WatchTarget.pluck(:id)).to eq([later.id])
  end

  it "名前か URL が無ければ 400、無い監視対象は 404 を返すこと" do
    post path, params: { name: "", url: }, as: :json
    expect(response).to have_http_status(:bad_request)
    delete "#{path}/0"
    expect(response).to have_http_status(:not_found)
  end
end
