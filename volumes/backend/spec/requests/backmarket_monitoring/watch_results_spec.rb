require "rails_helper"

RSpec.describe "Backmarket モニタリングの取得結果", type: :request do
  it "監視対象ごとに、新しい取得結果を5件まで返し、取得結果の無い監視対象は含めないこと" do
    watch_target = create(:backmarket_monitoring_watch_target)
    create(:backmarket_monitoring_watch_target)
    results = Array.new(6) do |i|
      create(:backmarket_monitoring_watch_result, watch_target:, price: 100_000 - i, crawled_at: i.hours.ago)
    end

    get "/api/v1/backmarket_monitoring/watch_results"

    expect(response).to have_http_status(:ok)
    sections = response.parsed_body.fetch("watch_result_sections")
    expect(sections.size).to eq(1)
    expect(sections.first).to include("watch_target_id" => watch_target.id, "watch_target_name" => watch_target.name,
                                      "url" => watch_target.url)
    expect(sections.first.fetch("watch_results").pluck("price")).to eq(results.first(5).map(&:price))
    expect(sections.first.fetch("watch_results").first.keys)
      .to match_array(%w[name price condition memory storage cpu stock_status crawled_at])
  end
end
