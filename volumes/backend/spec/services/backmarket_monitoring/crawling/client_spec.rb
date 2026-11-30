require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Client do
  let(:proxy) { { server: "host1:8080", username: "user", password: "pass" } }
  let(:url) { "https://www.backmarket.co.jp/ja-jp/p/macbook" }

  before { stub_const("ENV", ENV.to_h.merge("CURL_CFFI_PYTHON_COMMAND" => "/opt/python")) }

  def stub_process(stdout:, stderr: "", success: true)
    allow(Open3).to receive(:capture3)
      .and_return([stdout, stderr, instance_double(Process::Status, success?: success)])
  end

  it "プロキシと URL を環境変数で渡して取得し、応答を返すこと" do
    stub_process(stdout: { status: 200, url:, body: "<html></html>" }.to_json)

    response = described_class.get(url:, proxy:)

    expect(response).to have_attributes(status: 200, url:, body: "<html></html>")
    expect(Open3).to have_received(:capture3).with(
      hash_including("PROXY_URL" => "http://user:pass@host1:8080", "TARGET_URL" => url),
      "/opt/python", "-c", described_class::SCRIPT
    )
  end

  it "プロキシの認証情報に URL で使う記号があってもエンコードして渡すこと" do
    stub_process(stdout: { status: 200, url:, body: "" }.to_json)

    described_class.get(url:, proxy: proxy.merge(password: "p@ss:w/rd%"))

    expect(Open3).to have_received(:capture3)
      .with(hash_including("PROXY_URL" => "http://user:p%40ss%3Aw%2Frd%25@host1:8080"), any_args)
  end

  it "取得の処理が失敗したら、エラーの最後の行を付けて失敗すること" do
    stub_process(stdout: "", stderr: "Traceback\ncurl_cffi.requests.errors.RequestsError: timeout\n", success: false)

    expect { described_class.get(url:, proxy:) }
      .to raise_error(described_class::RequestFailed, "curl_cffi.requests.errors.RequestsError: timeout")
  end
end
