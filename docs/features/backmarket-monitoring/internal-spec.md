# Backmarket モニタリングの内部仕様

## 概要

- Backmarket の検索 API に、収集設定ごとの取得間隔で問い合わせ、出品者とモデルに当たる出品を取得する。
- 取得した出品を前回の収集結果と比べ、値が変わった出品だけを収集結果として保存し、値下がりと入荷を Discord に通知する。
- 取得、保存、通知は、Sidekiq のジョブで行う。画面は、収集設定と保存済みの収集結果を API で読み書きするだけで、取得を始めない。

## システム構成

```mermaid
flowchart LR
    browser(["ブラウザ"])
    frontend["frontend（Next.js）"]
    backend["backend（Rails の API）"]
    sidekiq["Sidekiq（crawl_process）"]
    mysql["MySQL"]
    redis["Redis"]
    proxylist(["プロキシの一覧"])
    proxy(["プロキシ"])
    backmarket(["Backmarket"])
    discord(["Discord"])
    browser -->|"画面を開く、フォームを送る"| frontend
    frontend -->|"API を呼ぶ"| backend
    backend -->|"収集設定と収集結果を読み書きする"| mysql
    sidekiq -->|"ジョブを受け取る、プロキシの一覧をキャッシュする"| redis
    sidekiq -->|"収集設定を読み、収集結果を保存する"| mysql
    sidekiq -->|"一覧を取得する"| proxylist
    sidekiq -->|"出品を取得する"| proxy
    proxy --> backmarket
    sidekiq -->|"変化通知を送る"| discord
```

## 機能一覧

- [収集設定の管理](#収集設定の管理)
- [出品の定期取得](#出品の定期取得)
- [収集結果の表示](#収集結果の表示)
- [変化通知](#変化通知)

## 機能詳細

### 収集設定の管理

- 画面（`volumes/frontend/features/backmarket-monitoring/`）のフォームが API（`Api::V1::BackmarketMonitoring::WatchTargetsController`）を呼び、`BackmarketMonitoring::WatchTarget` が入力を検証して保存する。入力できる形式と上限は、`WatchTarget` と [API スキーマ（TypeSpec）](../../../volumes/api-schema/backmarket-monitoring.tsp) でそろえる。
- モデルは、小文字にして保存し、引用符（`"`）と `\` を含むものを受け付けない。取得で、検索 API の条件式に `model_clean:"<モデル>"` の形で入れるためである。`model_clean` は小文字で、引用符と `\` は条件式を壊す。
- 出品者ページの URL を変えると、収集設定に保存した merchant_id を空に戻す。merchant_id は出品者ごとの値で、次の取得で読み直す（[出品の定期取得](#出品の定期取得)）。
- 取得間隔の選択肢は、`WatchTarget::CRAWL_INTERVAL_MINUTES` と、画面の `lib/crawlIntervals.ts` でそろえる。定期取得が10分ごとに起動するので、どちらも10分の倍数に限る。

### 出品の定期取得

- 取得と保存のコードは、`BackmarketMonitoring::Crawling::` に置く。`config/schedule.yml` の cron が、10分ごとに `Crawling::EnqueueSyncJob` を起動する。`EnqueueSyncJob` は、有効な収集設定のうち、最後に `Crawling::SyncJob` をキューに入れた時刻（`crawl_enqueued_at`）から取得間隔が経ったものだけ、`SyncJob` をキューに入れる。`SyncJob` は、1つの収集設定の取得、保存、通知を `Crawling::Syncer` に任せる。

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
- 検索 API は出品者を数値の merchant_id で絞るが、出品者ページの URL には merchant_id が無い。そのため、収集設定の merchant_id が空のときだけ、`Crawling::MerchantIdFetcher` が出品者ページの HTML の埋め込みデータから merchant_id を読み、収集設定に保存する。
- `Crawling::Crawler` は、検索 API に1回だけ問い合わせ、1000件までの出品を受け取る。`Crawling::Parser` は、応答の件数（`nbHits`）より受け取った出品が少ないときと、必須の項目が欠けた出品があるときに、取得を失敗にする。1000件を超えた出品や、読めなかった出品を、黙って落とさないためである。
- Backmarket への接続は、`Crawling::Client` が curl_cffi の Python を子プロセスで動かして行う。Python のコマンドは環境変数 `CURL_CFFI_PYTHON_COMMAND` で渡し、backend のコンテナのイメージで設定する。
- 接続は、`Crawling::Proxy` が環境変数 `DYNAMIC_PROXY_LIST_URL` の一覧から選んだプロキシを経由する。
- `Client` は、1回の接続を5秒で打ち切る。2xx 以外の応答、別のホストへの転送、チャレンジのページは、Backmarket に止められたとみなし、プロキシを替えて10回まで取り直す。
- 検索 API には、ブラウザと同じく、ダミーのアプリ ID とキー（`dummy_app_id` / `dummy_key`）と `BM-Search-Domain: search` を送る。本物のキーは Backmarket 側で付く。
- `Syncer` は、出品ごとに、その収集設定で最新の収集結果と比べ、`WatchResult::COMPARISON_ATTRIBUTES` の項目がすべて同じなら保存しない。同じ項目を、通知の「直近1日に同じ値の収集結果を保存していたか」の判定でも使う。
- 前回あって今回の取得に無い出品は、在庫を0にした収集結果を保存する。その出品がまた現れたときに、入荷として通知するためである。
- `Syncer` は、取得した出品を1件ずつ保存し、保存のたびに通知を呼ぶ。取得の全体を1つのトランザクションにはしない。
- 取得した出品が0件のときは、失敗にせず、何も保存しないで警告のログを残す。Backmarket 側の変更で出品を取得できなくなったときに、すべての出品を在庫0で保存し、直ったときにすべての出品を入荷として通知するのを防ぐためである。

### 収集結果の表示

- 収集結果のテーブルは、出品の値が変わるたびに行が増える履歴である。いまの出品の状態は、収集設定と出品の組ごとに `id` が最も大きい行（`WatchResult.latest_per_listing`）とし、API の表示と、取得での前回との比較で同じ行を使う。
- API（`Api::V1::BackmarketMonitoring::WatchResultsController`）は、その行のうち在庫のあるものを、収集設定ごとに価格の安い順で返す。

### 変化通知

- 通知のコードは、`BackmarketMonitoring::Notification::` に置く。`Syncer` が、収集結果を保存するたびに `Notification::ChangeNotifier` を呼ぶ。通知は、取得と同じジョブの中で、保存の直後に送る。収集設定に収集結果が1件も無い初回の取得では呼ばない。
- `ChangeNotifier` は、保存した収集結果と、その出品の前回の収集結果から理由を決め、`Notification::DiscordWebhook` で送る。送信に失敗したときは、ログに残すだけで、例外にしない。
- 送信先は、環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` に Discord の Webhook URL を設定する。未設定か、`https://discord.com/api/webhooks/` で始まらない値なら送らない。ローカルではリポジトリルートの `.env` に書き、ホストのリポジトリルートで `just up`（[ローカル環境の起動と状態確認](../../development/operations/local-environment.md)）を実行して backend の各コンテナを作り直す。

## 設計方針

### 商品モニタリングのコードを参照しない

- 機能どうしはコードを参照しない（[コーディング規約](../../development/coding-conventions.md#機能の名前)）ので、プロキシの取得と Discord への送信も、この機能の中に持つ。
- 取得間隔の選択肢・既定値・判定は、商品モニタリングの収集設定と同じにそろえるが、コードは共有しない。

### 収集設定の単位は、出品者とモデルの組にする

- 商品ページを1件ずつ登録する方式は、構成やグレードの数だけ登録が要るので採らない。

### 出品は、Backmarket の検索 API から取得する

- 出品者ページの一覧が使っている Backmarket の検索 API（`search.backmarket.co.jp`、Algolia 互換）に、出品者とモデルで問い合わせる。出品者ページの HTML を読む方式は、モデルで絞れず、全件（数百件・十数ページ）を取る必要があるので採らない。
- 検索 API は、Backmarket が自社の画面のために公開しているもので、公式に提供された API ではない。予告なく変わって取得できなくなることを受け入れ、変わったときに気づけるようにする（[信頼性](#信頼性)、[オブザーバビリティ](#オブザーバビリティ)）。

### ブラウザを使わず、curl_cffi で取得する

- Backmarket は Cloudflare のチャレンジで Camoufox・Chromium をほぼ止めるので、Chrome の TLS を真似る curl_cffi（`impersonate="chrome"`）で取得する。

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

## 非機能要件

### パフォーマンス

| 処理 | 量と時間を決めるもの | 限界 |
| --- | --- | --- |
| 出品の定期取得 | 10分ごとに、取得間隔が経った有効な収集設定の数だけ取得する。1つの収集設定の取得は、Backmarket への問い合わせ1回（merchant_id が空のときは2回）で、1回の問い合わせは、止められなければ1回の接続、止められ続けると最長で約50秒（5秒の接続を10回）かかる | 取得のジョブを処理するプロセスは、本番では同時に3つまでで、商品モニタリングの取得のジョブと分け合う。商品モニタリングの取得が3つを占めている間は、Backmarket の取得は始まらない。1つの収集設定の取得は30分で打ち切る。同じ収集設定の取得は重ねてキューに入れないので、遅れてもジョブは溜まらない |
| 収集結果の保存 | 取得した出品の数だけ、前回の収集結果と比べる。行を足すのは、値が変わった出品だけ | 履歴の行を消す処理は無い。値の変わる出品が多いほど、行は増え続ける |
| 収集結果の表示 | 履歴から、収集設定と出品の組ごとの最新の行を求め、在庫のあるものをすべて返す | ページに分けない。履歴の行と、在庫のある出品が増えるほど、読む量が増える |

### 信頼性

| 起こり得る失敗 | 機能の振る舞い | 残る影響 |
| --- | --- | --- |
| Backmarket に止められる、接続に失敗する | プロキシを替えて取り直し、それでも取得できなければ、Sidekiq が取得を3回まで再試行する。再試行でも失敗した収集設定は、次に取得間隔が経ったときに、また取得する | 取得できなかった間の値の変化は、収集結果に残らない。その間に値下がりして元に戻った出品は、通知しない |
| 検索 API が変わり、応答を読めない | 取得を失敗にする。再試行しても直らない | コードを直すまで、収集結果は最後に取得できたときのまま表示する |
| 検索 API が変わり、出品が0件で返る | 失敗にせず、何も保存しない | コードを直すまで、収集結果は最後に取得できたときのまま表示する。出品者がモデルの出品をすべて取り下げたときと、見分けられない |
| プロキシの一覧を取得できない、一覧が空 | 取り直さずに取得を失敗にし、Sidekiq の再試行に任せる | 一覧は1日キャッシュするので、一覧の中身が変わっても、1日は古い一覧を使う |
| 取得の途中で保存に失敗する | そこまでに保存した収集結果と、送った通知は残る。再試行では、保存済みの出品は前回と同じ値になるので、重ねて保存も通知もしない | 収集設定の初回の取得だったときは、再試行が初回として扱われず、残りの出品を入荷として通知する |
| Discord への送信に失敗する | 収集結果の保存は取り消さない | 次の取得では前回と同じ値になって保存しないので、その通知は送り直さない |
| 定期取得の起動に失敗する | 再試行しない。10分後の次の起動で、取得間隔が経った収集設定を取得する | 取得が10分遅れる |

### セキュリティ

| 守るもの | 起こり得ること | 守り方 |
| --- | --- | --- |
| サーバーから接続する先 | 利用者の入力した出品者ページの URL で、Backmarket 以外へ接続させられる | 出品者ページの URL は `https://www.backmarket.co.jp/ja-jp/s/<出品者>/<UUID>` の形だけを受け付ける。接続するコードも、接続する先を HTTPS の `www.backmarket.co.jp` と `search.backmarket.co.jp` に限り、別のホストへ転送された応答は失敗にする |
| 検索 API の条件式 | 利用者の入力したモデルで、条件を書き換えられる | モデルは引用符（`"`）と `\` を含むものを受け付けず、merchant_id は整数に限る |
| プロキシの認証情報 | プロセスの一覧から読まれる | 子プロセスに、引数でなく環境変数で渡す |
| プロキシの認証情報 | Redis から読まれる | 守っていない。取得したプロキシの一覧を、認証情報を含んだまま Redis にキャッシュする |
| Discord の Webhook URL | コードや DB から漏れる、Discord 以外へ送らされる | 環境変数で渡し、コードと DB に持たない。`https://discord.com/api/webhooks/` で始まる URL にだけ送る |
| 通知を受け取るチャンネル | Backmarket から取得した商品名などの文字列で、メンションが飛ぶ | メンションを無効にして送る |
| 収集設定と収集結果 | ログインしていない人が、API で読み書きする | 守っていない。この機能の API は、呼び出した人がログインしているかを確かめない |

### オブザーバビリティ

| 知りたいこと | 確かめる手段 |
| --- | --- |
| 取得が失敗していないか | ジョブの例外は、`BUGSNAG_API_KEY` を設定した環境では Bugsnag に送り、`BUGSNAG_DISCORD_WEBHOOK_URL` も設定した環境では Discord にも送る。再試行と失敗したジョブは、Sidekiq の管理画面（`/sidekiq`）で確かめる |
| 取得が動いているか | Sidekiq の管理画面で、cron の起動とキューを確かめる。画面からは分からない。収集結果の取得日時は、値が変わった時刻で、最後に取得した時刻ではないためである |
| 取得できているのに、出品が0件になっていないか | ログでしか確かめられない。例外にならないので、Bugsnag には送らない |
| 通知を送れているか | ログでしか確かめられない。例外にならないので、Bugsnag には送らない |
| 処理にどれだけ時間がかかっているか | 本番では、Datadog が backend と Sidekiq の処理をトレースする |

ログは、ローカルではホストのリポジトリルートで `just logs` を実行し、本番では [本番ログの調査](../../development/operations/production-logs.md) の手順で見る。

| ログ | 残すとき | 考えられる原因 |
| --- | --- | --- |
| `BackmarketMonitoring::Crawling::SyncJob` の失敗、`Backmarket returned` | Backmarket に止められて、取得できなかった | 検索 API の受け方の変更（ダミーの認証情報やヘッダーを受け付けない）、Cloudflare の強化、プロキシの枯渇 |
| `returned no listings` | 取得した出品が0件だった | 検索 API で絞り込みに使う項目の名前（`merchant_id`・`model_clean`）の変更、モデル名の変更、出品者がモデルの出品をすべて取り下げた |
| `Search response`、`Unparsable` | 応答を読めなかった | 応答の項目名（`listingID`・`stockRaw` など）の変更 |
| `Discord notification failed` | 通知の送信に失敗した | Webhook の削除、Discord の障害 |
