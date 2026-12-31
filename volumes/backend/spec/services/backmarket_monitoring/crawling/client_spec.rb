require "rails_helper"

RSpec.describe BackmarketMonitoring::Crawling::Client do
  let(:proxy) { { server: "host1:8080", username: "user", password: "p@ss:w/rd%" } }
  let(:browsers) { [] }
  let(:url) { "https://search.backmarket.co.jp/1/indexes/*/queries" }

  before do
    stub_const("ENV", ENV.to_h.merge("CURL_CFFI_PYTHON_COMMAND" => "/opt/python"))
    allow(BackmarketMonitoring::Crawling::Proxy).to receive(:call).and_return(proxy)
    allow(Kernel).to receive(:sleep)
  end

  def process(success: true, stderr: "", **payload)
    stdout = success ? { status: 200, url:, body: "{}", cf_mitigated: nil, **payload }.to_json : ""
    [stdout, stderr, instance_double(Process::Status, success?: success)]
  end

  it "プロキシの認証情報をエンコードして環境変数で渡し、応答を返すこと" do
    allow(Open3).to receive(:capture3).and_return(process(body: "ok"))

    response = described_class.fetch(url:, method: "POST", headers: { "a" => "b" }, body: "{}")

    expect(response).to have_attributes(status: 200, body: "ok")
    expect(Open3).to have_received(:capture3).with(
      hash_including("PROXY_URL" => "http://user:p%40ss%3Aw%2Frd%25@host1:8080", "TARGET_URL" => url,
                     "METHOD" => "POST", "HEADERS" => '{"a":"b"}', "BODY" => "{}", "TIMEOUT_SECONDS" => "5",
                     "IMPERSONATE" => satisfy { %w[safari firefox].include?(it) }),
      "/opt/python", "-c", described_class::SCRIPT
    )
  end

  it "403・チャレンジのページ・別ホストへの転送・子プロセスの失敗では、プロキシを替えて取り直すこと" do
    allow(Open3).to receive(:capture3).and_return(
      process(status: 403), process(url: "https://www.backmarket.co.jp/testchallengepage?next=x"),
      process(url: "https://example.com/"), process(success: false, stderr: "Traceback\nTimeout\n"), process(body: "ok")
    )

    expect(described_class.fetch(url:).body).to eq("ok")
    expect(BackmarketMonitoring::Crawling::Proxy).to have_received(:call).exactly(5).times
  end

  it "片方のブラウザにチャレンジが返ったら、もう片方だけで取り直すこと" do
    allow(Open3).to receive(:capture3) do |env, *|
      browsers << env["IMPERSONATE"]
      case browsers.size
      when 1 then process(status: 403, cf_mitigated: "challenge")
      when 2..5 then process(status: 403)
      else process(body: "ok")
      end
    end

    expect(described_class.fetch(url:).body).to eq("ok")
    expect(browsers.drop(1)).to eq(%w[safari firefox].without(browsers.first) * 5)
  end

  it "両方のブラウザにチャレンジが返ったら、それ以上取り直さずに失敗すること" do
    allow(Open3).to receive(:capture3) do |env, *|
      browsers << env["IMPERSONATE"]
      process(status: 403, cf_mitigated: "challenge")
    end

    expect { described_class.fetch(url:) }.to raise_error(
      described_class::Challenged, /\ACloudflare challenge from #{Regexp.escape(url)} \(403, (safari|firefox)\)\z/
    )
    expect(browsers).to contain_exactly("safari", "firefox")
  end

  it "取り直しても止められたら失敗し、Backmarket 以外の URL は取得しないこと" do
    allow(Open3).to receive(:capture3).and_return(process(status: 403))

    expect { described_class.fetch(url:) }.to raise_error(described_class::Blocked)
    expect(Open3).to have_received(:capture3).exactly(described_class::FETCH_TRIES).times
    expect { described_class.fetch(url: "https://example.com/") }.to raise_error(ArgumentError)
  end
end
