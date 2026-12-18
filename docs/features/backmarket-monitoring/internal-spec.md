# Backmarket モニタリングの内部仕様

## 概要

- Backmarket の検索 API に、収集設定ごとの取得間隔で問い合わせ、出品者とモデルに当たる出品を取得する。
- 取得した出品を前回の収集結果と比べ、値が変わった出品だけを収集結果として保存し、値下がりと入荷を Discord に通知する。
- 取得、保存、通知は、Sidekiq のジョブで行う。画面は、収集設定と保存済みの収集結果を API で読み書きするだけで、取得を始めない。

## 構成

```mermaid
flowchart LR
    screen["画面"]
    api["API"]
    crawling["取得と保存"]
    notification["通知"]
    model["モデル"]
    cron(["sidekiq-cron"])
    proxies(["プロキシの一覧"])
    backmarket(["Backmarket"])
    discord(["Discord"])
    db(["DB"])
    screen -->|"収集設定の読み書き、収集結果の読み取り"| api
    api -->|"検証と保存、読み取り"| model
    cron -->|"10分ごとに起動する"| crawling
    crawling -->|"プロキシを選ぶ"| proxies
    crawling -->|"出品を取得する"| backmarket
    crawling -->|"収集結果を保存する"| model
    crawling -->|"保存した収集結果を渡す"| notification
    notification -->|"変化通知を送る"| discord
    model -->|"読み書きする"| db
```

| 構成要素 | コード | 役割 |
| --- | --- | --- |
| 画面 | `volumes/frontend/app/backmarket-monitoring/`、`volumes/frontend/features/backmarket-monitoring/` | 収集結果と収集設定の画面を表示し、API を呼ぶ |
| API | `Api::V1::BackmarketMonitoring::` | 収集設定の一覧・登録・更新・削除と、表示する収集結果の読み取りを受け付ける |
| 取得と保存 | `BackmarketMonitoring::Crawling::` | 定期取得のジョブと、Backmarket への問い合わせ、応答の読み取り、収集結果の保存を持つ |
| 通知 | `BackmarketMonitoring::Notification::` | 通知する理由を決め、Discord に送る |
| モデル | `BackmarketMonitoring::WatchTarget`、`BackmarketMonitoring::WatchResult` | 収集設定の検証と正規化、収集結果どうしの値の比較を持つ。テーブルは[テーブル一覧](#テーブル一覧)を参照する |

## API 一覧

- [`GET /api/v1/backmarket_monitoring/watch_targets`](../../development/api/schema/README.md#get-apiv1backmarket_monitoringwatch_targets)
- [`POST /api/v1/backmarket_monitoring/watch_targets`](../../development/api/schema/README.md#post-apiv1backmarket_monitoringwatch_targets)
- [`PUT /api/v1/backmarket_monitoring/watch_targets/{id}`](../../development/api/schema/README.md#put-apiv1backmarket_monitoringwatch_targetsid)
- [`DELETE /api/v1/backmarket_monitoring/watch_targets/{id}`](../../development/api/schema/README.md#delete-apiv1backmarket_monitoringwatch_targetsid)
- [`GET /api/v1/backmarket_monitoring/watch_results`](../../development/api/schema/README.md#get-apiv1backmarket_monitoringwatch_results)

## テーブル一覧

- [`backmarket_monitoring_watch_targets`](../../development/database/schema/backend-db/backmarket_monitoring_watch_targets.md)
- [`backmarket_monitoring_watch_results`](../../development/database/schema/backend-db/backmarket_monitoring_watch_results.md)

```mermaid
erDiagram
  backmarket_monitoring_watch_targets {
    bigint id PK
  }
  backmarket_monitoring_watch_results {
    bigint id PK
    bigint watch_target_id FK
  }
  backmarket_monitoring_watch_targets ||--o{ backmarket_monitoring_watch_results : "has many"
```

## 機能の実現

### 収集設定の管理

- 画面のフォームが API を呼び、`WatchTarget` が入力を検証して保存する。入力できる形式と上限は、`WatchTarget` と [API スキーマ（TypeSpec）](../../../volumes/api-schema/backmarket-monitoring.tsp) でそろえる。
- モデルは、小文字にして保存し、引用符（`"`）と `\` を含むものを受け付けない。取得で、検索 API の条件式に `model_clean:"<モデル>"` の形で入れるためである。`model_clean` は小文字で、引用符と `\` は条件式を壊す。
- 出品者ページの URL を変えると、収集設定に保存した merchant_id を空に戻す。merchant_id は出品者ごとの値で、次の取得で読み直す（[出品の定期取得](#出品の定期取得)）。
- 取得間隔の選択肢は、`WatchTarget::CRAWL_INTERVAL_MINUTES` と、画面の `lib/crawlIntervals.ts` でそろえる。定期取得が10分ごとに起動するので、どちらも10分の倍数に限る。

### 出品の定期取得

- `config/schedule.yml` の cron が、10分ごとに `Crawling::EnqueueSyncJob` を起動する。`EnqueueSyncJob` は、有効な収集設定のうち、最後に `Crawling::SyncJob` をキューに入れた時刻（`crawl_enqueued_at`）から取得間隔が経ったものだけ、`SyncJob` をキューに入れる。`SyncJob` は、1つの収集設定の取得、保存、通知を `Crawling::Syncer` に任せる。

  ```mermaid
  sequenceDiagram
      participant cron as sidekiq-cron
      participant enqueue as EnqueueSyncJob
      participant sync as SyncJob（Syncer）
      participant page as 出品者ページ
      participant search as 検索 API
      participant db as DB
      participant discord as Discord
      cron->>enqueue: 10分ごとに起動する
      enqueue->>sync: 取得間隔が経った有効な収集設定ごとに、キューに入れる
      opt 収集設定の merchant_id が空
          sync->>page: HTML を取得する
          sync->>db: merchant_id を保存する
      end
      sync->>search: merchant_id とモデルで問い合わせる
      search-->>sync: 出品の一覧
      sync->>db: 前回と値が違う出品を保存し、消えた出品を在庫0で保存する
      sync->>discord: 値下がりと入荷を通知する
  ```

- 取得間隔が経ったかは、`EnqueueSyncJob` を実行した時刻でなく、cron が起動した時刻で判定する。時刻は、`config/schedule.yml` の `date_as_argument` でジョブに渡す。`EnqueueSyncJob` がキューで待たされても、取得間隔がずれないようにするためである。
- `EnqueueSyncJob` と `SyncJob` は、`config/sidekiq/crawl_process.yml` のプロセスが処理する。このプロセスは商品モニタリングの取得のジョブも処理し、同時に実行できるジョブの数を分け合う。
- 検索 API は出品者を数値の merchant_id で絞るが、出品者ページの URL には merchant_id が無い。そのため、収集設定の merchant_id が空のときだけ、`Crawling::MerchantIdFetcher` が出品者ページの HTML の埋め込みデータから merchant_id を読み、収集設定に保存する。
- `Crawling::Crawler` は、検索 API に1回だけ問い合わせ、1000件までの出品を受け取る。`Crawling::Parser` は、応答の件数（`nbHits`）より受け取った出品が少ないときと、必須の項目が欠けた出品があるときに、取得を失敗にする。1000件を超えた出品や、読めなかった出品を、黙って落とさないためである。
- Backmarket への接続は、`Crawling::Client` が curl_cffi の Python を子プロセスで動かして行う。Python のコマンドは環境変数 `CURL_CFFI_PYTHON_COMMAND` で渡し、backend のコンテナのイメージで設定する。
- Backmarket に止められたとき（2xx 以外の応答、別のホストへの転送、チャレンジのページ）と、接続に失敗したときは、`Client` が、`Crawling::Proxy` の選び直したプロキシで取り直す。プロキシは、環境変数 `DYNAMIC_PROXY_LIST_URL` の一覧から選ぶ。
- `Syncer` は、出品ごとに、その収集設定で最新の収集結果と比べ、`WatchResult::COMPARISON_ATTRIBUTES` の項目がすべて同じなら保存しない。同じ項目を、通知の「直近1日に同じ値の収集結果を保存していたか」の判定でも使う。
- 前回あって今回の取得に無い出品は、在庫を0にした収集結果を保存する。その出品がまた現れたときに、入荷として通知するためである。
- 取得した出品が0件のときは、何も保存せず、警告のログ（`returned no listings`）を残す。Backmarket 側の変更で出品を取得できなくなったときに、すべての出品を在庫0で保存し、直ったときにすべての出品を入荷として通知するのを防ぐためである。
- 取得、応答の読み取り、保存の失敗は、`SyncJob` の例外になり、Sidekiq が3回まで再試行する。

### 収集結果の表示

- 収集結果のテーブルは、出品の値が変わるたびに行が増える履歴である。いまの出品の状態は、収集設定と出品の組ごとに `id` が最も大きい行（`WatchResult.latest_per_listing`）とし、API の表示と、取得での前回との比較で同じ行を使う。
- API は、その行のうち在庫のあるものを、収集設定ごとに価格の安い順で返す。

### 変化通知

- `Syncer` が、収集結果を保存するたびに `Notification::ChangeNotifier` を呼ぶ。通知は、取得と同じジョブの中で、保存の直後に送る。収集設定に収集結果が1件も無い初回の取得では呼ばない。
- `ChangeNotifier` は、保存した収集結果と、その出品の前回の収集結果から理由を決め、`Notification::DiscordWebhook` で送る。
- 送信先は、環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` に Discord の Webhook URL を設定する。未設定か、`https://discord.com/api/webhooks/` で始まらない値なら送らない。ローカルではリポジトリルートの `.env` に書き、ホストのリポジトリルートで `just up`（[ローカル環境の起動と状態確認](../../development/operations/local-environment.md)）を実行して backend の各コンテナを作り直す。
- 送信に失敗したときは、ログに残し、収集結果の保存は取り消さない。次の取得では前回と同じ値になって保存しないので、送信に失敗した通知は送り直さない。

## 設計方針

### 商品モニタリングのコードを参照しない

- 機能どうしはコードを参照しない（[コーディング規約](../../development/coding-conventions.md#機能の名前)）ので、プロキシの取得と Discord への送信も、この機能の中に持つ。
- 取得間隔の選択肢・既定値・判定は、商品モニタリングの収集設定と同じにそろえるが、コードは共有しない。

### 収集設定の単位は、出品者とモデルの組にする

- 商品ページを1件ずつ登録する方式は、構成やグレードの数だけ登録が要るので採らない。

### 出品は、Backmarket の検索 API から取得する

- 出品者ページの一覧が使っている Backmarket の検索 API（`search.backmarket.co.jp`、Algolia 互換）に、出品者とモデルで問い合わせる。出品者ページの HTML を読む方式は、モデルで絞れず、全件（数百件・十数ページ）を取る必要があるので採らない。
- 検索 API は、Backmarket が自社の画面のために公開しているもので、公式に提供された API ではない。予告なく変わり得る。
- 検索 API には、ブラウザと同じく、ダミーのアプリ ID とキー（`dummy_app_id` / `dummy_key`）と `BM-Search-Domain: search` を送る。本物のキーは Backmarket 側で付く。

### ブラウザを使わず、curl_cffi で取得する

- Backmarket は Cloudflare のチャレンジで Camoufox・Chromium をほぼ止めるので、Chrome の TLS を真似る curl_cffi（`impersonate="chrome"`）で取得する。

## 失敗の調べ方

取得と通知の失敗は、画面に表示しない。ローカルではホストのリポジトリルートで `just logs` を実行し、本番では [本番ログの調査](../../development/operations/production-logs.md) の手順で、次の手がかりの文字列を検索する。

| 症状 | 手がかり | 考えられる原因 |
| --- | --- | --- |
| 取得が毎回失敗する | `BackmarketMonitoring::Crawling::SyncJob` の失敗、`Backmarket returned` | 検索 API の受け方の変更（ダミーの認証情報やヘッダーを受け付けない）、Cloudflare の強化、プロキシの枯渇 |
| 収集結果が増えない | `returned no listings` | 検索 API で絞り込みに使う項目の名前（`merchant_id`・`model_clean`）の変更、モデル名の変更、出品者がモデルの出品をすべて取り下げた |
| 取得はできるが失敗する | `Search response`、`Unparsable` | 応答の項目名（`listingID`・`stockRaw` など）の変更 |
| 通知が届かない | `Discord notification failed` | Webhook の削除、Discord の障害 |

出品者ページで同じ出品者・モデルの一覧を開き、出品があるのに `returned no listings` が続くなら、検索 API の変更を疑う。
