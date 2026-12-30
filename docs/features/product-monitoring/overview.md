# 商品モニタリング

## 概要

- 複数のサイトにある欲しい商品の、最安値と相場を調べ、値下がりと新着に気づくための機能。
- 収集設定に検索ワードとサイト、または検索結果URLを登録すると、6つのサイト（メルカリ、Yahoo!フリマ、ヤフオク、イオシス、じゃんぱら、トレファク）から出品を集め、保存条件に合うものを収集結果として保存する。モニターは、保存した収集結果から抽出条件に合うものを選んで表示し、最安値の値下がりと新着を Discord に通知し、日次相場を集計する。
- モニターは特定の収集設定と結び付かず、すべての収集設定の収集結果から選ぶ。そのため、先に収集設定で欲しい商品が集まるようにしてから、モニターで絞り込む。
- 在庫は集めた時点のもので、リアルタイムではない。サイトの検索結果に現れなくなった出品も収集結果に残るため、表示に古い情報が含まれることがある。

## システム構成

```mermaid
flowchart LR
    browser(["ブラウザ"])
    frontend["frontend"]
    bff["BFF"]
    crawl["batch（一覧の取得）"]
    detail["batch（個別ページの確認）"]
    general["batch（通知と集計）"]
    playwright["Playwright サーバー"]
    mysql["MySQL"]
    redis["Redis"]
    proxylist(["プロキシの一覧の提供元"])
    proxy(["プロキシ"])
    sites(["サイト"])
    discord(["Discord"])
    browser -->|"画面を開く、操作する、サムネイルを読む"| frontend
    frontend -->|"サーバー側から API を呼ぶ"| bff
    frontend -->|"サムネイルを取得する"| sites
    bff -->|"設定・取得の状況・除外・日次相場を読み書きし、収集結果を読んで消す"| mysql
    bff -->|"取得のジョブを入れる"| redis
    crawl -->|"ジョブを入れて受け取る、プロキシの一覧をキャッシュする"| redis
    crawl -->|"収集設定を読んでジョブを入れた時刻を書く、収集結果と取得の状況を読み書きする"| mysql
    detail -->|"ジョブを受け取る、プロキシの一覧をキャッシュする"| redis
    detail -->|"収集結果の販売状態を書く、無くなった出品の収集結果を消す"| mysql
    crawl -->|"プロキシの一覧を受け取る"| proxylist
    detail -->|"プロキシの一覧を受け取る"| proxylist
    crawl -->|"プロキシを渡してページを開かせる"| playwright
    detail -->|"プロキシを渡してページを開かせる"| playwright
    playwright -->|"ページを開く"| proxy
    proxy --> sites
    general -->|"ジョブを入れて受け取る"| redis
    general -->|"モニターと収集結果を読み、評価の基準と日次相場を書く"| mysql
    general -->|"通知を送る"| discord
```

## 機能一覧

- [収集設定の管理](crawling.md#収集設定の管理)
- [出品の取得](crawling.md#出品の取得)
- [取得の状況の表示](crawling.md#取得の状況の表示)
- [モニターの管理](monitors.md#モニターの管理)
- [収集結果の表示](crawl-results.md#収集結果の表示)
- [収集結果の検索](crawl-results.md#収集結果の検索)
- [出品者の除外](exclusions.md#出品者の除外)
- [出品の除外](exclusions.md#出品の除外)
- [最安値通知と新着通知](monitors.md#最安値通知と新着通知)
- [日次相場の集計](daily-market-prices.md#日次相場の集計)
- [日次相場の表示](daily-market-prices.md#日次相場の表示)

## 画面一覧

| 画面 | パス | 役割 |
| --- | --- | --- |
| モニターの一覧 | `/product-monitoring/monitors` | モニターごとに、新着の収集結果・販売中の最安値・直近30日の平均取引価格を見る。収集結果のカードを隠し、数字だけの表示に切り替えられる。モニターを追加・編集・複製・削除する |
| モニターの詳細 | `/product-monitoring/monitors/<id>` | 1つのモニターの販売中の最安値・直近30日の平均取引価格・抽出条件・収集結果・日次相場を見る |
| 収集設定の一覧 | `/product-monitoring/crawl-settings` | 収集設定ごとに、取得の状況と新着の収集結果を見る。収集設定を追加・編集・複製・削除する |
| 収集設定の詳細 | `/product-monitoring/crawl-settings/<id>` | 1つの収集設定の取得の状況と収集結果を見る。すぐに取得する |
| 収集結果を検索 | `/product-monitoring/crawl-results/search` | 全収集設定の収集結果を条件で探し、その条件からモニターを登録する |
| 除外する出品者 | `/product-monitoring/excluded-sellers` | 除外する出品者を登録・解除する |
| 除外した出品 | `/product-monitoring/excluded-listings` | 除外した出品を見て、除外を取り消す |

## 画面遷移図

```mermaid
flowchart LR
    sidebar(["サイドバー"])
    tabs(["画面上部のタブ"])
    monitors["モニターの一覧"]
    monitor["モニターの詳細"]
    settings["収集設定の一覧"]
    setting["収集設定の詳細"]
    search["収集結果を検索"]
    sellers["除外する出品者"]
    listings["除外した出品"]
    product(["商品ページ（各サイト）"])
    sidebar -->|"「商品モニタリング」"| monitors
    tabs -->|"「モニター」"| monitors
    tabs -->|"「収集設定」"| settings
    tabs -->|"「収集結果を検索」"| search
    tabs -->|"「除外」"| sellers
    monitors -->|"モニターの名前"| monitor
    monitor -->|"パンくずの「モニター」"| monitors
    settings -->|"収集設定の名前"| setting
    setting -->|"パンくずの「収集設定」"| settings
    sellers -->|"タブ「除外した出品」"| listings
    listings -->|"タブ「除外する出品者」"| sellers
    monitors -->|"カード"| product
    monitor -->|"カード"| product
    settings -->|"カード"| product
    setting -->|"カード"| product
    search -->|"カード"| product
    listings -->|"出品の名前"| product
```

- 画面上部のタブは、どの画面にも表示する。

## ビジネスルール

### 必須語・除外語・価格帯の判定

- 出品名に、すべての必須語を含み、除外語を1つも含まない出品が合う。含むかは部分一致で決める。
- 比べる前に、出品名と語句の両方で、全角と半角の違い（Unicode の NFKC 正規化でそろうもの）と大文字小文字の違いをなくし、空白をすべて取り除く。

  | 語句 | 合う出品名の例 |
  | --- | --- |
  | 必須語 `"iPad Pro"` | `ｉＰａｄ　Ｐｒｏ`、`iPadPro`、`ipad pro 11インチ` |
  | 必須語 `"iPhone 15"` | `iPhone 15 Pro`、`iPhone 150` |
  | 除外語 `ジャンク` | `ジャンク品`（この出品は外れる） |

- 価格帯は下限と上限の値を含む。空欄の側は制限しない。
- 収集設定の保存条件、モニターの抽出条件、収集結果の検索で、同じ判定をする。保存条件の判定と抽出条件の判定は別々に実装してあるので、変えるときは両方を同時に変える。
- フォームでは、複数の語句を半角・全角スペースで区切る。連続した区切りや入力の前後の区切りは無視する。カンマや読点は語句の一部として扱う。
- スペースを含む語句は、`"iPad Pro" 64GB` のように半角のダブルクォートで囲む。この例は `iPad Pro` と `64GB` の2語になる。囲んだ語句の中でダブルクォートやバックスラッシュを入力するときは、それぞれ `\"`、`\\` と書く。既存の条件や検索から引き継いだ条件も、語句のまとまりを保つ形式で表示する。

### 表示する収集結果

- [除外した出品](exclusions.md#除外した出品)と[除外する出品者](exclusions.md#除外する出品者)の収集結果は、収集設定の一覧と詳細、モニターの一覧と詳細、収集結果の検索、最安値、最安値通知と新着通知、取引と日次相場から外す。モニターごとではなく、すべてに共通する。収集結果を読む処理を足すときも、[2つの条件を両方とも付ける](exclusions.md#照合)。
- 除外しても収集結果は消さず、読むときに外す。除外と解除は、次の表示と通知の評価から効く。送った通知は取り消せない。
- 除外、解除、収集結果の削除をしても、保存済みの日次相場はすぐには変わらず、次の集計で反映する。最安値通知の基準も、除外と解除のときには作り直さない。
- 複数の収集設定が同じ出品（サイトと出品IDの組）を集めていても、モニターの一覧と詳細、収集結果の検索、最安値、新着通知、取引と日次相場では、1件として扱う。

### 販売状態

- 販売状態は「すべて」「販売中」「売り切れ」で切り替える。販売中は販売中と分かっているもので、販売状態が不明なものは「すべて」にだけ含める。売れた日が無い売り切れも、「売り切れ」と「すべて」に含める。
- 最安値（モニターの一覧と詳細の最安値と、最安値通知）と新着通知も、「販売中」と同じく、販売状態が不明なものを含めない。
- 販売状態と売れた日の決め方は、[サイトごとに違う](crawling.md#販売状態の確認)。

## API一覧

| API | 役割 |
| --- | --- |
| [`GET /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settings) | 収集設定の管理と取得の状況の表示で、収集設定の一覧の画面を組み立てるために呼ぶ |
| [`POST /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settings) | 収集設定の管理で、登録と複製のときに呼ぶ |
| [`GET /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settingsid) | 収集設定の管理と取得の状況の表示で、収集設定の詳細の画面を組み立てるために呼ぶ |
| [`PUT /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringcrawl_settingsid) | 収集設定の管理で、編集のときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_settingsid) | 収集設定の管理で、削除のときに呼ぶ |
| [`POST /api/v1/product_monitoring/crawl_settings/{id}/sync`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settingsidsync) | 出品の取得で、「取得して保存」の取得のジョブを入れるために呼ぶ |
| [`GET /api/v1/product_monitoring/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_results) | 収集結果の表示で、収集設定の一覧と詳細のカードを読むために呼ぶ |
| [`POST /api/v1/product_monitoring/crawl_results/search`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_resultssearch) | 収集結果の検索で、条件に合う収集結果を1ページ読むために呼ぶ |
| [`DELETE /api/v1/product_monitoring/crawl_results/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_resultsid) | 収集結果の表示で、カードの「削除」のときに呼ぶ |
| [`GET /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitors) | モニターの管理で一覧と詳細を組み立て、最安値通知と新着通知で送信先が使えるかを表示するために呼ぶ |
| [`POST /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitors) | モニターの管理で、登録・複製と、収集結果の検索の条件からの登録のときに呼ぶ |
| [`PUT /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringmonitorsid) | モニターの管理で、編集のときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringmonitorsid) | モニターの管理で、削除のときに呼ぶ |
| [`GET /api/v1/product_monitoring/monitors/{id}/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidcrawl_results) | 収集結果の表示で、モニターの一覧の新着と、モニターの詳細の1ページを読むために呼ぶ |
| [`GET /api/v1/product_monitoring/monitors/{id}/summary`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidsummary) | 収集結果の表示で、モニターの一覧と詳細の、最安値と直近30日の平均取引価格を読むために呼ぶ |
| [`POST /api/v1/product_monitoring/monitors/{id}/aggregate_daily_market_prices`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitorsidaggregate_daily_market_prices) | 日次相場の集計で、「直近1年を集計」のときに呼ぶ |
| [`GET /api/v1/product_monitoring/daily_market_prices`](../../development/api/schema/README.md#get-apiv1product_monitoringdaily_market_prices) | 日次相場の表示で、モニターの詳細のグラフを組み立てるために呼ぶ |
| [`GET /api/v1/product_monitoring/monitors/{id}/transactions`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidtransactions) | 日次相場の表示で、取引のカードを読み、期間の中央値・最安・最高とサイト別の相場を求めるために呼ぶ |
| [`GET /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_sellers) | 出品者の除外で、除外する出品者の画面を組み立てるために呼ぶ |
| [`POST /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_sellers) | 出品者の除外で、画面とカードから登録するときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/excluded_sellers/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_sellersid) | 出品者の除外で、解除のときに呼ぶ |
| [`GET /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_listings) | 出品の除外で、除外した出品の画面を組み立てるために呼ぶ |
| [`POST /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_listings) | 出品の除外で、カードの「除外」のときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/excluded_listings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_listingsid) | 出品の除外で、「取り消す」のときに呼ぶ |

## テーブル一覧

| テーブル | 役割 |
| --- | --- |
| [`product_monitoring_crawl_settings`](../../development/database/schema/backend-db/product_monitoring_crawl_settings.md) | 収集設定の管理が読み書きする。出品の取得が、取得する収集設定を選ぶために読み、ジョブを入れた時刻を書く。取得の状況の判定が、保存し直した時刻を読む |
| [`product_monitoring_crawl_statuses`](../../development/database/schema/backend-db/product_monitoring_crawl_statuses.md) | 出品の取得が、成功と失敗の時刻を書く。取得の状況の表示が判定のために読む。収集設定の管理が、外したサイトの行と、削除した収集設定の行を消す |
| [`product_monitoring_crawl_results`](../../development/database/schema/backend-db/product_monitoring_crawl_results.md) | 出品の取得が書き、保存条件に合わない行と、個別ページが無くなった出品の行を消す。収集結果の表示と検索、通知、日次相場の集計と表示、除外した出品の一覧が読む。収集結果の表示の「削除」と収集設定の削除で消える |
| [`product_monitoring_monitors`](../../development/database/schema/backend-db/product_monitoring_monitors.md) | モニターの管理が読み書きする。最安値通知と新着通知が評価の基準を読み書きし、評価と日次相場の集計の間ロックする |
| [`product_monitoring_daily_market_prices`](../../development/database/schema/backend-db/product_monitoring_daily_market_prices.md) | 日次相場の集計が書き、日次相場の表示と、モニターの一覧と詳細の直近30日の平均取引価格が読む。モニターの管理が、抽出条件を変えたときと削除で消す |
| [`product_monitoring_excluded_sellers`](../../development/database/schema/backend-db/product_monitoring_excluded_sellers.md) | 出品者の除外が読み書きする。収集結果を読むすべての処理が、外す出品を決めるために読む |
| [`product_monitoring_excluded_listings`](../../development/database/schema/backend-db/product_monitoring_excluded_listings.md) | 出品の除外が読み書きする。収集結果を読むすべての処理が、外す出品を決めるために読む |

```mermaid
erDiagram
  product_monitoring_crawl_settings {
    bigint id PK
  }
  product_monitoring_crawl_statuses {
    bigint id PK
    bigint crawl_setting_id FK
    string platform
  }
  product_monitoring_crawl_results {
    bigint id PK
    bigint crawl_setting_id FK
    string platform
    string external_id
    string seller_id
  }
  product_monitoring_monitors {
    bigint id PK
  }
  product_monitoring_daily_market_prices {
    bigint id PK
    bigint monitor_id FK
  }
  product_monitoring_excluded_sellers {
    bigint id PK
    string platform
    string seller_id
  }
  product_monitoring_excluded_listings {
    bigint id PK
    string platform
    string external_id
  }
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_statuses : "has many"
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_results : "has many"
  product_monitoring_monitors ||--o{ product_monitoring_daily_market_prices : "has many"
  product_monitoring_monitors }o..o{ product_monitoring_crawl_results : "外部キーのない、抽出条件での抽出"
  product_monitoring_excluded_sellers |o..o{ product_monitoring_crawl_results : "外部キーのない、platform と seller_id の照合"
  product_monitoring_excluded_listings |o..o{ product_monitoring_crawl_results : "外部キーのない、platform と external_id の照合"
```
