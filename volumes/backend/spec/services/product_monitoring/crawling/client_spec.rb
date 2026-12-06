require "rails_helper"

RSpec.describe ProductMonitoring::Crawling::Client do
  let(:page) { instance_double(Playwright::Page) }
  let(:context) { instance_double(Playwright::BrowserContext, new_page: page) }
  let(:browser) { instance_double(Playwright::Browser, new_context: context) }
  let(:route_handler) { {} }
  let(:proxy) { { server: "proxy.example:8080", username: "user", password: "pass" } }

  before do
    stub_const("ENV", ENV.to_h.merge("PLAYWRIGHT_URL" => "ws://playwright"))
    allow(ProductMonitoring::Crawling::Proxy).to receive(:call).and_return(proxy)
    allow(Playwright).to receive(:connect_to_browser_server).and_yield(browser)
    allow(page).to receive(:route) { |_pattern, handler| route_handler[:call] = handler }
  end

  def route_for(url:, resource_type:, **)
    route = instance_double(Playwright::Route, abort: nil, fallback: nil)
    request = instance_double(Playwright::Request, url:, resource_type:)

    described_class.execute(**) { route_handler[:call].call(route, request) }
    route
  end

  it "プロキシと User-Agent を設定したコンテキストでページを開くこと" do
    route_for(url: "https://example.com/", resource_type: "document", user_agent: "custom-agent")

    expect(browser).to have_received(:new_context).with(userAgent: "custom-agent", proxy:)
  end

  it "プロキシが無いときはブラウザへ接続せずに失敗すること" do
    allow(ProductMonitoring::Crawling::Proxy).to receive(:call)
      .and_raise(ProductMonitoring::Crawling::Proxy::Unavailable)

    expect { described_class.execute { nil } }.to raise_error(ProductMonitoring::Crawling::Proxy::Unavailable)
    expect(Playwright).not_to have_received(:connect_to_browser_server)
  end

  describe "一時的な失敗の取り直し" do
    let(:proxies) { [proxy, { server: "proxy2.example:8080", username: "u", password: "p" }] }

    before do
      allow(ProductMonitoring::Crawling::Proxy).to receive(:call).and_return(*proxies)
      allow(Kernel).to receive(:sleep)
      allow(Rails.logger).to receive(:warn)
    end

    def execute_failing(*errors)
      calls = 0
      result = described_class.execute do
        calls += 1
        raise errors[calls - 1] if calls <= errors.size

        :fetched
      end
      [result, calls]
    end

    it "ブラウザとの接続が切れたら、別のプロキシと新しい接続でブロックをやり直すこと" do
      expect(execute_failing(IOError.new("closed stream"))).to eq([:fetched, 2])
      expect(Playwright).to have_received(:connect_to_browser_server).twice
      expect(browser).to have_received(:new_context).with(userAgent: described_class::USER_AGENT, proxy: proxies[1])
      expect(Rails.logger).to have_received(:warn).with("Crawl retried: try=2 IOError: closed stream")
    end

    it "ブラウザサーバーの再起動・クラッシュとプロキシの失敗を取り直し、ログに URL を出さないこと" do
      errors = [
        Playwright::TargetClosedError.new,
        Playwright::Error.new(message: "Target crashed "),
        Playwright::Error.new(message: "net::ERR_TUNNEL_CONNECTION_FAILED at https://example.com/search?q=secret"),
        Playwright::WebSocketClient::TransportError.new("Connection refused - connect(2) for \"playwright\" port 8888")
      ]
      errors.each { |error| expect(execute_failing(error)).to eq([:fetched, 2]) }
      expect(Rails.logger).to have_received(:warn)
        .with("Crawl retried: try=2 Playwright::Error: net::ERR_TUNNEL_CONNECTION_FAILED")
      expect(Rails.logger).not_to have_received(:warn).with(/secret/)
    end

    it "待ちを延ばしながら最大回数まで試し、すべて失敗したら最後の例外を投げること" do
      sleeps = []
      allow(Kernel).to receive(:sleep) { |seconds| sleeps << seconds }
      errors = Array.new(described_class::EXECUTE_TRIES) { |n| IOError.new("closed stream #{n}") }
      expect { execute_failing(*errors) }.to raise_error(IOError, "closed stream #{described_class::EXECUTE_TRIES - 1}")
      expect(Playwright).to have_received(:connect_to_browser_server).exactly(described_class::EXECUTE_TRIES).times
      expect(sleeps).to eq([1, 2, 4])
    end

    it "サイトの応答やページの内容による失敗とタイムアウトは取り直さないこと" do
      errors = [RuntimeError.new("Non-success HTTP response: 403"), IOError.new("other"),
                Playwright::Error.new(message: "Execution context was destroyed"),
                Playwright::TimeoutError.new(message: "Timeout 30000ms exceeded.")]
      errors.each do |error|
        expect { execute_failing(error) }.to raise_error(error)
      end
      expect(Playwright).to have_received(:connect_to_browser_server).exactly(errors.size).times
    end
  end

  it "画像・フォントとブロックリストの URL を止め、それ以外は読み込むこと" do
    expect(route_for(url: "https://example.com/a.png", resource_type: "image")).to have_received(:abort)
    expect(route_for(url: "https://example.com/a.woff2", resource_type: "font")).to have_received(:abort)
    expect(route_for(url: "https://analytics.tiktok.com/events.js", resource_type: "script")).to have_received(:abort)
    expect(route_for(url: "https://example.com/app.js", resource_type: "script")).to have_received(:fallback)
  end

  it "指定したときだけ画像とスクリプトの扱いを変えること" do
    expect(route_for(url: "https://example.com/a.png", resource_type: "image",
                     allow_images: true)).to have_received(:fallback)
    expect(route_for(url: "https://yads.c.yimg.jp/a.png", resource_type: "image",
                     allow_images: true)).to have_received(:abort)
    expect(route_for(url: "https://example.com/app.js", resource_type: "script",
                     block_scripts: true)).to have_received(:abort)
    expect(route_for(url: "https://example.com/", resource_type: "document",
                     block_scripts: true)).to have_received(:fallback)
  end

  it "許可したホストのスクリプトだけをブロックリストから外すこと" do
    host = "paypayfleamarket.c.yimg.jp"
    expect(route_for(url: "https://#{host}/app.js", resource_type: "script",
                     allow_script_host: host)).to have_received(:fallback)
    expect(route_for(url: "https://#{host}/app.js", resource_type: "script")).to have_received(:abort)
    expect(route_for(url: "https://#{host}/a.png", resource_type: "image",
                     allow_script_host: host)).to have_received(:abort)
    expect(route_for(url: "https://evil.example/#{host}/app.js", resource_type: "script",
                     allow_script_host: host)).to have_received(:abort)
  end

  it "許可したホストの CSS だけをブロックリストから外すこと" do
    host = "web-jp-assets-v2.mercdn.net"
    expect(route_for(url: "https://#{host}/a.css", resource_type: "stylesheet",
                     allow_style_host: host)).to have_received(:fallback)
    expect(route_for(url: "https://#{host}/a.css", resource_type: "stylesheet")).to have_received(:abort)
    expect(route_for(url: "https://ads.example/a.css", resource_type: "stylesheet",
                     allow_style_host: host)).to have_received(:abort)
  end
end
