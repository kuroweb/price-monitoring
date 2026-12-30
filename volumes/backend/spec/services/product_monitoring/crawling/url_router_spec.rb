require "rails_helper"

RSpec.describe ProductMonitoring::Crawling::UrlRouter do
  let(:crawling) { ProductMonitoring::Crawling }

  def route(url)
    described_class.call(crawl_setting: build(:product_monitoring_crawl_setting, search_urls: [url])).keys.first
  end

  describe ".call" do
    def urls_by_site(search_keyword: nil, platforms: [], search_urls: [])
      described_class.call(crawl_setting: build(:product_monitoring_crawl_setting, search_keyword:, platforms:,
                                                                                   search_urls:))
    end

    it "検索ワードをサイトごとの検索URLにし、ヤフオクは出品中と落札相場の両方を作ること" do
      expect(urls_by_site(search_keyword: "iPad Pro &", platforms: %w[yahoo_auction yahoo_fleamarket janpara])).to eq(
        crawling::YahooAuction => ["https://auctions.yahoo.co.jp/search/search?p=iPad+Pro+%26",
                                   "https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=iPad+Pro+%26"],
        crawling::YahooFleamarket => ["https://paypayfleamarket.yahoo.co.jp/search/iPad%20Pro%20%26"],
        crawling::Janpara => ["https://www.janpara.co.jp/sale/search/result/?KEYWORDS=iPad+Pro+%26"]
      )
    end

    it "検索ワードから作ったURLのあとに、そのサイトの検索結果URLを並べること" do
      expect(urls_by_site(search_keyword: "phone", platforms: ["iosys"],
                          search_urls: ["https://iosys.co.jp/items?q=x", "https://jp.mercari.com/search?search_keyword=x"]))
        .to eq(crawling::Iosys => ["https://iosys.co.jp/items?q=phone", "https://iosys.co.jp/items?q=x"],
               crawling::Mercari => ["https://jp.mercari.com/search?search_keyword=x"])
    end

    it "対応する検索ページを、そのサイトの一覧に振り分けること" do
      expect(route("https://jp.mercari.com/search?search_keyword=phone")).to eq(crawling::Mercari)
      expect(route("https://iosys.co.jp/items?q=phone")).to eq(crawling::Iosys)
      expect(route("https://www.janpara.co.jp/sale/search/result/?KEYWORDS=iPad+Pro"))
        .to eq(crawling::Janpara)
      expect(route("https://ec.treasure-f.com/search?word=x")).to eq(crawling::TreasureFactory)
    end

    it "出品中と落札相場の両方のオークション検索を振り分け、クエリのない検索は拒否すること" do
      %w[search/search closedsearch/closedsearch].each do |path|
        expect(route("https://auctions.yahoo.co.jp/#{path}?p=ipad")).to eq(crawling::YahooAuction)
        expect { route("https://auctions.yahoo.co.jp/#{path}") }
          .to raise_error(ArgumentError, "ヤフオクの検索結果URLには、検索条件（? より後）を含めてください")
      end
    end

    it "クエリのない Yahoo!フリマの検索パスを受け入れ、不正なパスを拒否すること" do
      expect(route("https://paypayfleamarket.yahoo.co.jp/search/iPad%20Pro"))
        .to eq(crawling::YahooFleamarket)
      {
        "/search/" => "検索結果URLには、サイトの検索結果ページのURLを指定してください",
        "/search/a/b" => "検索結果URLには、サイトの検索結果ページのURLを指定してください",
        "/search/a%2Fb" => "Yahoo!フリマの検索ワードには / と制御文字を使用できません",
        "/search/%FF" => "Yahoo!フリマの検索ワードは UTF-8 でエンコードしてください"
      }.each do |path, message|
        expect { route("https://paypayfleamarket.yahoo.co.jp#{path}") }.to raise_error(ArgumentError, message)
      end
    end

    it "検索ワードのない検索を拒否すること" do
      {
        "https://jp.mercari.com/search" => "メルカリの検索結果URLには、検索条件（? より後）を含めてください",
        "https://iosys.co.jp/items" => "イオシスの検索結果URLには、検索条件（? より後）を含めてください",
        "https://ec.treasure-f.com/search" => "トレファクの検索結果URLには、検索条件（? より後）を含めてください",
        "https://www.janpara.co.jp/sale/search/result/?KEYWORDS=+" => "じゃんぱらの検索結果URLには、検索ワード（KEYWORDS）を含めてください",
        "https://www.janpara.co.jp/sale/search/result/" => "じゃんぱらの検索結果URLには、検索ワード（KEYWORDS）を含めてください"
      }.each do |url, message|
        expect { route(url) }.to raise_error(ArgumentError, message)
      end
    end

    it "検索ワードから作った URL が長すぎるとき、検索ワードを短くするよう求めること" do
      expect { urls_by_site(search_keyword: "あ" * 255, platforms: ["mercari"]) }
        .to raise_error(ArgumentError, "検索ワードが長すぎます。短くしてください")
    end

    it "エンコード済みや重複パラメータを含む iosys のグループ検索を拒否すること" do
      ["t=g", "q=phone&%74=%67", "t=x&t=g"].each do |query|
        expect { route("https://iosys.co.jp/items?#{query}") }
          .to raise_error(ArgumentError, /個別出品.*t=gなし/)
      end
    end

    {
      "検索結果URLのサイトには対応していません" => [
        "https://jp.mercari.com.evil/search?q=x", "https://127.0.0.1/search?q=x",
        "https://janpara.co.jp/sale/search/result/?KEYWORDS=x"
      ],
      "検索結果URLには、サイトの検索結果ページのURLを指定してください" => [
        "https://jp.mercari.com/item/abc", "https://www.janpara.co.jp/sale/search/detail/?KEYWORDS=x",
        "https://ec.treasure-f.com/item/1?x=1"
      ],
      "検索結果URLは https:// で始め、ユーザー名とポート番号を含めないでください" => [
        "http://jp.mercari.com/search?q=x", "https://user@jp.mercari.com/search?q=x",
        "https://jp.mercari.com:444/search?q=x", "mailto:x", "mailto:", "MAILTO:x", "gid:x"
      ],
      "検索結果URLに空白と制御文字は使用できません" => ["https://jp.mercari.com/search?q=a b"],
      "検索結果URLの形式が正しくありません" => ["https://jp.mercari.com/search?q=%zz", "https://jp.mercari.com/search?q=日本語"]
    }.each do |message, urls|
      urls.each do |url|
        it "対応しない URL #{url} を、理由の文言を付けて拒否すること" do
          expect { route(url) }.to raise_error(ArgumentError, message)
        end
      end
    end
  end
end
