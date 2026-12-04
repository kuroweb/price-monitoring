require "rails_helper"

RSpec.describe ProductMonitoring::CrawlStatus::Recorder do
  let(:crawl_setting) { create(:product_monitoring_crawl_setting) }
  let(:iosys) { ProductMonitoring::Crawling::Iosys }
  let(:mercari) { ProductMonitoring::Crawling::Mercari }
  let(:status) { crawl_setting.crawl_statuses.find_by!(platform: "iosys") }

  before { described_class.prepare(crawl_setting:, platforms: [iosys]) }

  describe ".prepare" do
    it "サイトごとの行を作り、既存の行は変えないこと" do
      status.update!(last_succeeded_at: 1.hour.ago)
      described_class.prepare(crawl_setting:, platforms: [iosys, mercari])
      expect(crawl_setting.crawl_statuses.pluck(:platform)).to contain_exactly("iosys", "mercari")
      expect(status.reload.last_succeeded_at).to be_present
    end
  end

  describe ".prune" do
    it "渡したサイト以外の行を消すこと" do
      described_class.prepare(crawl_setting:, platforms: [mercari])
      described_class.prune(crawl_setting:, platforms: [mercari])
      expect(crawl_setting.crawl_statuses.pluck(:platform)).to eq(["mercari"])
    end
  end

  describe ".track" do
    it "失敗しなかったら最終成功日時を記録し、ブロックの戻り値を返すこと" do
      expect(described_class.track(crawl_setting:, platform: "iosys") { :done }).to eq(:done)
      expect(status.last_succeeded_at).to be_present
    end

    it "検索URLの失敗があったら成功にしないこと" do
      described_class.track(crawl_setting:, platform: "iosys") do
        described_class.failed(crawl_setting:, platform: "iosys", error: RuntimeError.new("blocked"))
      end
      expect(status).to have_attributes(last_succeeded_at: nil, last_error: "RuntimeError: blocked")
    end

    it "例外を記録して投げ直し、成功しても直近のエラーを消さないこと" do
      expect do
        described_class.track(crawl_setting:, platform: "iosys") { raise Timeout::Error, "execution expired" }
      end.to raise_error(Timeout::Error)
      expect(status).to have_attributes(last_failed_at: be_present, last_error: "Timeout::Error: execution expired")

      described_class.track(crawl_setting:, platform: "iosys") { nil }
      expect(status.reload).to have_attributes(last_succeeded_at: be_present,
                                               last_error: "Timeout::Error: execution expired")
    end

    it "検索URLの失敗を記録済みなら、全URL失敗の例外で上書きしないこと" do
      expect do
        described_class.track(crawl_setting:, platform: "iosys") do
          described_class.failed(crawl_setting:, platform: "iosys",
                                 error: RuntimeError.new("Search page has no extractable listings"))
          raise "All search URLs failed"
        end
      end.to raise_error("All search URLs failed")
      expect(status.last_error).to eq("RuntimeError: Search page has no extractable listings")
    end
  end

  describe ".summary" do
    it "取得先のホストだけを残し、プロキシの接続先・認証情報と検索条件を伏せること" do
      error = RuntimeError.new(
        "net::ERR_TUNNEL_CONNECTION_FAILED at https://jp.mercari.com/search?keyword=secret " \
        "via http://user:pass@proxy.example.com:8080 (10.0.0.1) to proxy.example.com:3128 for me@example.com"
      )
      expect(described_class.summary(error)).to eq(
        "RuntimeError: net::ERR_TUNNEL_CONNECTION_FAILED at https://jp.mercari.com " \
        "via [FILTERED] ([FILTERED]) to [FILTERED] for [FILTERED]"
      )
    end

    it "URL の外にある検索ワードと保存条件の語を、大文字小文字を問わず伏せること" do
      error = RuntimeError.new('Timeout waiting for text="Secret Phone 256GB" without "junk"')
      expect(described_class.summary(error, terms: ["secret phone", "256gb", "JUNK"]))
        .to eq('RuntimeError: Timeout waiting for text="[FILTERED] [FILTERED]" without "[FILTERED]"')
    end

    it "3文字未満の語は伏せず、重なる語は長い方で伏せること" do
      error = RuntimeError.new("Error at Pro Max page")
      expect(described_class.summary(error, terms: ["ro", "Pro", "Pro Max", nil]))
        .to eq("RuntimeError: Error at [FILTERED] page")
    end

    it "失敗の記録では、収集設定の検索ワード・必須語・除外語を伏せること" do
      crawl_setting.update!(search_keyword: "secret phone", platforms: ["iosys"], search_urls: [],
                            required_keywords: ["256gb"], negative_keywords: ["junk"])
      error = RuntimeError.new("no listings for Secret Phone 256GB junk")
      described_class.failed(crawl_setting:, platform: "iosys", error:)
      expect(status.last_error).to eq("RuntimeError: no listings for [FILTERED] [FILTERED] [FILTERED]")
    end

    it "255文字に切り詰めること" do
      expect(described_class.summary(RuntimeError.new("a" * 300)).length).to eq(255)
    end
  end
end
