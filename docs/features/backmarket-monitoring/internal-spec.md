# Backmarket モニタリングの内部仕様

## 概要

- 出品は、Backmarket の検索 API に、収集設定ごとの取得間隔で問い合わせて取得する。ブラウザは使わず、プロキシを経由する。
- 取得、保存、通知は、Sidekiq のジョブが、収集設定ごとに1つのジョブで続けて行う。
- 収集結果は、出品の値が変わったときだけ行を足す履歴として持つ。前回の行との違いから、保存するかと、通知する理由を決める。
- 画面は、収集設定と保存済みの収集結果を backend の API で読み書きするだけで、取得を始めない。

## システム構成

```mermaid
flowchart LR
    browser(["ブラウザ"])
    frontend["frontend"]
    backend["backend"]
    sidekiq["Sidekiq"]
    mysql["MySQL"]
    redis["Redis"]
    proxylist(["プロキシの一覧"])
    proxy(["プロキシ"])
    backmarket(["Backmarket"])
    discord(["Discord"])
    browser -->|"画面を開く、フォームを送る"| frontend
    frontend -->|"API を呼ぶ"| backend
    backend -->|"収集設定と収集結果を読み書きする"| mysql
    redis -->|"定期取得のジョブを渡す"| sidekiq
    sidekiq -->|"収集設定を読み、収集結果を保存する"| mysql
    sidekiq -->|"プロキシの一覧をキャッシュする"| redis
    sidekiq -->|"一覧を取得する"| proxylist
    sidekiq -->|"出品を取得する"| proxy
    proxy --> backmarket
    sidekiq -->|"変化通知を送る"| discord
```

| 構成要素 | この機能での役割 |
| --- | --- |
| frontend | Next.js。収集結果と収集設定の画面を描き、サーバー側から backend の API を呼ぶ。ブラウザは backend を直接呼ばない |
| backend | Rails。API で収集設定を読み書きし、表示する収集結果を返す |
| Sidekiq | `config/sidekiq/crawl_process.yml` のプロセス。定期取得のジョブを実行し、取得、保存、通知を行う。商品モニタリングの取得のジョブも、同じプロセスが実行する |
| MySQL | 収集設定と収集結果を持つ |
| Redis | Sidekiq のキューと cron のスケジュール、プロキシの一覧のキャッシュを持つ |
| プロキシの一覧 | 環境変数 `DYNAMIC_PROXY_LIST_URL` の URL が返す、プロキシの接続先と認証情報の一覧 |
| プロキシ | Backmarket への接続を中継する |
| Backmarket | 出品者ページ（`www.backmarket.co.jp`）と、検索 API（`search.backmarket.co.jp`）を提供する |
| Discord | Webhook で変化通知を受け取る |

## 機能一覧

| 機能 | 起点 | 実行する構成要素 |
| --- | --- | --- |
| [収集設定の管理](#収集設定の管理) | 収集設定の画面での登録、編集、複製、削除 | frontend、backend |
| [出品の定期取得](#出品の定期取得) | 10分ごとの cron | Sidekiq |
| [収集結果の表示](#収集結果の表示) | 収集結果の画面の表示 | frontend、backend |
| [変化通知](#変化通知) | 出品の定期取得での、収集結果の保存 | Sidekiq |

## 機能詳細

### 収集設定の管理

- コード: frontend の `features/backmarket-monitoring/`、backend の `Api::V1::BackmarketMonitoring::WatchTargetsController`、`BackmarketMonitoring::WatchTarget`
- API: `GET`・`POST` `/api/v1/backmarket_monitoring/watch_targets`、`PUT`・`DELETE` `/api/v1/backmarket_monitoring/watch_targets/{id}`
- テーブル: `backmarket_monitoring_watch_targets`。削除では `backmarket_monitoring_watch_results` も消す
- 処理フロー:

  ```mermaid
  sequenceDiagram
      participant browser as ブラウザ
      participant frontend as frontend
      participant backend as backend
      participant mysql as MySQL
      browser->>frontend: フォームを送る
      frontend->>backend: 登録、更新、削除の API を呼ぶ
      backend->>backend: WatchTarget で入力を正規化し、検証する
      backend->>mysql: 収集設定を保存する
      backend-->>frontend: 保存した収集設定
      frontend->>frontend: 収集設定と収集結果の画面を再検証する
      frontend-->>browser: 結果を表示する
  ```

- 処理:
  - 複製は、複製元の値を入れた登録のフォームを開くだけで、API は登録と同じものを使う。
  - 出品者ページの URL は、`?` と `#` 以降を取り除いてから、`https://www.backmarket.co.jp/ja-jp/s/<出品者>/<UUID>` の形かを検証する。出品者ページでモデルを絞ると、URL の `#` 以降に条件が付くためである。
  - モデルは、小文字にし、重複を除いて保存する。1件以上20件まで、1件は100文字までで、引用符（`"`）と `\` を含むものは受け付けない。取得で、検索 API の条件式に `model_clean:"<モデル>"` の形で入れるためである。`model_clean` は小文字で、引用符と `\` は条件式を壊す。
  - 取得間隔は、`WatchTarget::CRAWL_INTERVAL_MINUTES` の値だけを受け付ける。画面の選択肢（`lib/crawlIntervals.ts`）と、同じ値にそろえる。定期取得が10分ごとに起動するので、どちらも10分の倍数に限る。
  - 出品者ページの URL を変えると、収集設定に保存した merchant_id を空に戻す。merchant_id は出品者ごとの値で、次の取得で読み直す。
  - 収集設定の削除は、その収集設定の収集結果も、同じ処理の中で消す。
  - 登録、更新、削除の後は、収集設定の画面と収集結果の画面の両方を再検証する。収集結果の画面も、収集設定の名前と出品者ページの URL を表示するためである。
- 失敗時:
  - 検証に通らない入力は、backend が 400 を返す。どの項目が通らなかったかは返さないので、フォームは「収集設定の追加に失敗しました」「収集設定の更新に失敗しました」とだけ表示する。
  - ブラウザから frontend を呼べなかったときは、フォームに「通信に失敗しました。時間をおいて再試行してください。」と表示する。

### 出品の定期取得

- コード: `BackmarketMonitoring::Crawling::`、`config/schedule.yml`
- テーブル: `backmarket_monitoring_watch_targets`（読み取りと、merchant_id、`crawl_enqueued_at` の更新）、`backmarket_monitoring_watch_results`（読み取りと追加）
- 処理フロー:

  ```mermaid
  sequenceDiagram
      participant cron as cron
      participant enqueue as EnqueueSyncJob
      participant sync as SyncJob
      participant backmarket as Backmarket
      participant mysql as MySQL
      participant notifier as 変化通知
      cron->>enqueue: 10分ごとに起動する
      enqueue->>mysql: 有効で、取得間隔が経った収集設定を選ぶ
      enqueue->>sync: 選んだ収集設定ごとに、キューに入れる
      opt 収集設定の merchant_id が空
          sync->>backmarket: 出品者ページを取得する
          sync->>mysql: 読み取った merchant_id を保存する
      end
      sync->>backmarket: 検索 API に、merchant_id とモデルで問い合わせる
      backmarket-->>sync: 出品の一覧
      sync->>mysql: 出品ごとの最新の収集結果を読む
      loop 取得した出品ごと
          opt 最新の収集結果と値が違う
              sync->>mysql: 収集結果を足す
              sync->>notifier: 足した収集結果と、前回の収集結果を渡す
          end
      end
      sync->>mysql: 前回あって今回無い出品に、在庫0の収集結果を足す
  ```

- 処理:
  - `Crawling::EnqueueSyncJob` は、有効な収集設定のうち、最後にキューに入れた時刻（`crawl_enqueued_at`）から取得間隔が経ったものを選び、収集設定ごとに `Crawling::SyncJob` をキューに入れる。
  - 取得間隔が経ったかは、`EnqueueSyncJob` を実行した時刻でなく、cron が起動した時刻で判定する。時刻は、`config/schedule.yml` の `date_as_argument` でジョブに渡す。`EnqueueSyncJob` がキューで待たされても、取得間隔がずれないようにするためである。
  - 同じ収集設定の `SyncJob` は、キューにあるか実行中の間は、重ねてキューに入れない。
  - 検索 API は出品者を数値の merchant_id で絞るが、出品者ページの URL には merchant_id が無い。そのため、収集設定の merchant_id が空のときだけ、出品者ページの HTML の埋め込みデータから読み、収集設定に保存する。
  - 検索 API には、1つの収集設定につき1回だけ問い合わせ、1000件までの出品を受け取る。ブラウザと同じく、ダミーのアプリ ID とキー（`dummy_app_id` / `dummy_key`）と `BM-Search-Domain: search` を送る。本物のキーは Backmarket 側で付く。
  - Backmarket への接続は、curl_cffi の Python を子プロセスで動かして行う（[ブラウザを使わず、curl_cffi で取得する](#ブラウザを使わずcurl_cffi-で取得する)）。Python のコマンドは環境変数 `CURL_CFFI_PYTHON_COMMAND` で渡し、backend のコンテナのイメージで設定する。接続は、プロキシの一覧から選んだプロキシを経由し、5秒で打ち切る。
  - 収集結果のテーブルは履歴なので、いまの出品の状態は、収集設定と出品の組ごとに `id` が最も大きい行（`WatchResult.latest_per_listing`）とする。取得した出品は、この行と比べ、`WatchResult::COMPARISON_ATTRIBUTES` の項目（商品名、構成、グレード、価格、在庫、商品ページの URL）がすべて同じなら、収集結果を足さない。
  - 収集結果は、出品ごとに1件ずつ足し、足すたびに[変化通知](#変化通知)を呼ぶ。取得の全体を、1つのトランザクションにはしない。
  - 前回あって今回の取得に無い出品は、在庫を0にした収集結果を足す。その出品がまた現れたときに、入荷として通知するためである。
- 失敗時:
  - 2xx 以外の応答、別のホストへの転送、チャレンジのページは、Backmarket に止められたとみなし、プロキシを替えて10回まで取り直す。接続に失敗したときも同じである。
  - 応答の件数（`nbHits`）より受け取った出品が少ないときと、必須の項目が欠けた出品があるときは、取得を失敗にする。1000件を超えた出品や、読めなかった出品を、黙って落とさないためである。
  - プロキシの一覧が空のときと、出品者ページから merchant_id を読めないときは、取り直さずに取得を失敗にする。
  - 取得した出品が0件のときは、失敗にせず、何も保存しないで警告のログを残す。Backmarket 側の変更で出品を取得できなくなったときに、すべての出品を在庫0で保存し、直ったときにすべての出品を入荷として通知するのを防ぐためである。
  - 取得の失敗は `SyncJob` の例外になり、Sidekiq が3回まで再試行する。1つの収集設定の取得は、30分で打ち切って失敗にする。
  - `EnqueueSyncJob` は、失敗しても再試行しない。10分後の次の起動で、取得間隔が経った収集設定をまた選ぶ。

### 収集結果の表示

- コード: frontend の `app/backmarket-monitoring/page.tsx`、backend の `Api::V1::BackmarketMonitoring::WatchResultsController`
- API: `GET /api/v1/backmarket_monitoring/watch_results`、`GET /api/v1/backmarket_monitoring/watch_targets`
- テーブル: `backmarket_monitoring_watch_targets`、`backmarket_monitoring_watch_results`（どちらも読み取り）
- 処理フロー:

  ```mermaid
  sequenceDiagram
      participant browser as ブラウザ
      participant frontend as frontend
      participant backend as backend
      participant mysql as MySQL
      browser->>frontend: 収集結果の画面を開く
      frontend->>backend: 収集結果と、収集設定の一覧を取得する
      backend->>mysql: 出品ごとの最新の収集結果のうち、在庫のあるものを読む
      backend-->>frontend: 収集設定ごとにまとめた収集結果
      frontend-->>browser: 画面を表示する
  ```

- 処理:
  - backend は、出品ごとの最新の収集結果（`WatchResult.latest_per_listing`）のうち、在庫のあるものを、価格の安い順に読み、収集設定ごとにまとめて返す。出品の定期取得が前回との比較に使う行と、同じ行である。
  - 在庫のある出品が無い収集設定は、返さない。
  - ページには分けず、当てはまる収集結果をすべて返す。
  - 収集設定の一覧は、画面の「編集」でフォームを開くために取得する。
- 失敗時:
  - どちらかの API が 2xx 以外を返したときは、画面全体をエラーの画面にする。

### 変化通知

- コード: `BackmarketMonitoring::Notification::`
- テーブル: `backmarket_monitoring_watch_results`（読み取り）
- 処理フロー:

  ```mermaid
  sequenceDiagram
      participant sync as SyncJob
      participant notifier as ChangeNotifier
      participant mysql as MySQL
      participant discord as Discord
      sync->>notifier: 足した収集結果と、前回の収集結果を渡す
      notifier->>notifier: 在庫があり、入荷か値下がりに当たるかを判定する
      notifier->>mysql: 直近1日に、同じ出品で同じ値の収集結果があるかを読む
      opt 当たっていて、同じ値の収集結果が無い
          notifier->>discord: Webhook に本文を送る
      end
  ```

- 処理:
  - 出品の定期取得と同じジョブの中で、収集結果を足した直後に呼ぶ。収集設定に収集結果が1件も無い初回の取得では、呼ばない。すべての出品が新しく見えるためである。
  - 通知する理由は、足した収集結果と、その出品の前回の収集結果だけから決める。条件は[外部仕様の通知の条件](external-spec.md#通知の条件)のとおり。
  - 直近1日に同じ値の収集結果があるかの判定には、保存するかの判定と同じ項目（`WatchResult::COMPARISON_ATTRIBUTES`）を使う。
  - 送信先は、環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` に Discord の Webhook URL を設定する。未設定か、`https://discord.com/api/webhooks/` で始まらない値なら送らない。ローカルではリポジトリルートの `.env` に書き、ホストのリポジトリルートで `just up`（[ローカル環境の起動と状態確認](../../development/operations/local-environment.md)）を実行して backend の各コンテナを作り直す。
  - 本文は、2000文字までに切り詰め、メンションを無効にして送る。
- 失敗時:
  - 送信に失敗したときは、ログに残すだけで、例外にしない。収集結果の保存は取り消さず、同じジョブの残りの出品の処理を続ける。

## 設計方針

### 商品モニタリングのコードを参照しない

- 機能どうしはコードを参照しない（[コーディング規約](../../development/coding-conventions.md#機能の名前)）ので、プロキシの取得と Discord への送信も、この機能の中に持つ。
- 取得間隔の選択肢・既定値・判定は、商品モニタリングの収集設定と同じにそろえるが、コードは共有しない。

### 収集設定の単位は、出品者とモデルの組にする

- 商品ページを1件ずつ登録する方式は、構成やグレードの数だけ登録が要るので採らない。

### 出品は、Backmarket の検索 API から取得する

- 出品者ページの一覧が使っている Backmarket の検索 API（`search.backmarket.co.jp`、Algolia 互換）に、出品者とモデルで問い合わせる。出品者ページの HTML を読む方式は、モデルで絞れず、全件（数百件・十数ページ）を取る必要があるので採らない。
- 検索 API は、Backmarket が自社の画面のために公開しているもので、公式に提供された API ではない。予告なく変わって取得できなくなることを受け入れる。

### ブラウザを使わず、curl_cffi で取得する

- Backmarket は Cloudflare のチャレンジで Camoufox・Chromium をほぼ止めるので、Chrome の TLS を真似る curl_cffi（`impersonate="chrome"`）で取得する。

### 収集結果は、値が変わったときだけ行を足す履歴にする

- 収集結果の行は、足すだけで、書き換えない。出品のいまの状態を持つ行は別に作らず、収集設定と出品の組ごとの最新の行を、いまの状態として読む。
- 保存するかの判定、通知する理由の判定、表示する出品の選び方は、どれもこの最新の行に頼る。
- 取得のたびに行を足す方式と違い、取得日時は値が変わった時刻になり、最後に取得した時刻は残らない。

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

- 目標は、有効な収集設定を、それぞれの取得間隔（最短10分）のうちに取得し終えることである。収集結果の画面を表示する時間の目標は、定めていない。
- 想定する収集設定の数は、定めていない。1つの収集設定で扱える出品は、1000件までである。収集結果の行は消さないので、値の変わる出品があるかぎり増え続ける。
- 取得は、収集設定ごとに別のジョブにし、本番では同時に3つまで実行する。1つの収集設定の取得は、検索 API への1回の問い合わせで済み、1回の接続は5秒で打ち切る。
- 先に限界になるのは、同時に実行できるジョブの数である。この3つは商品モニタリングの取得のジョブと分け合うので、商品モニタリングの取得が3つを占めている間は、Backmarket の取得は始まらず、取得間隔より遅れる。
- 収集結果の表示は、ページに分けずにすべて返す。在庫のある出品と、履歴の行が増えるほど、表示のために読む量が増える。

### 信頼性

- 止まってよい時間と、失ってよいデータの目標は、定めていない。いまは、取得できなかった間の値の変化を取りこぼす作りである。
- 取得は、Backmarket、プロキシ、プロキシの一覧に頼る。どれかが使えない間は、取得が止まる。変化通知は、Discord に頼る。Discord が使えない間は、通知だけが止まり、取得と保存は続く。
- 取得の失敗は、プロキシを替えた取り直し（10回まで）、ジョブの再試行（3回まで）、次に取得間隔が経ったときの取得、の順に自動でやり直す。画面から人が取得をやり直す操作は無い。
- 取得をやり直しても、収集結果と通知は重ならない。前回と同じ値の出品は、保存も通知もしないためである。重なるのは、収集設定の初回の取得が保存の途中で失敗したときで、やり直しでは残りの出品を入荷として通知する。
- 失敗したときに失われるものは、2つある。取得できなかった間に変わって元に戻った値と、送信に失敗した通知である。送信に失敗した通知は、送り直さない。

### セキュリティ

- この機能の API は、呼び出した人がログインしているかを確かめない。利用できる人の制限は、定めていない。
- 利用者の入力のうち、サーバーの接続先になる出品者ページの URL と、検索 API の条件式に入るモデルを、保存の前に制限する。URL は Backmarket の出品者ページの形だけを受け付け、モデルは引用符（`"`）と `\` を含むものを受け付けない。
- サーバーから接続する先は、Backmarket（`www.backmarket.co.jp`、`search.backmarket.co.jp`）、プロキシ、プロキシの一覧の URL、Discord の Webhook である。Backmarket への接続は、別のホストへ転送された応答を失敗にする。通知は、`https://discord.com/api/webhooks/` で始まる URL にだけ送る。
- 秘密の値は、プロキシの認証情報、プロキシの一覧の URL、Discord の Webhook URL である。どれも環境変数で渡し、コードと DB に持たない。プロキシの認証情報は、接続のための子プロセスにも、引数でなく環境変数で渡す。ただし、取得したプロキシの一覧は、認証情報を含んだまま Redis にキャッシュする。
- 利用者の個人の情報は持たない。
- Backmarket から取得した商品名などの文字列は、通知の本文にそのまま入る。メンションは無効にして送る。

### オブザーバビリティ

- 記録するのはログである。取得の失敗（ジョブの例外）、取得した出品が0件だったこと（警告）、通知の送信の失敗（エラー）を残す。この機能のためのメトリクスは無い。本番では、Datadog が backend と Sidekiq の処理をトレースする。
- 知らせるのは、ジョブの例外だけである。`BUGSNAG_API_KEY` を設定した環境では Bugsnag に送り、`BUGSNAG_DISCORD_WEBHOOK_URL` も設定した環境では Discord にも送る。
- ログは、ローカルではホストのリポジトリルートで `just logs` を実行し、本番では [本番ログの調査](../../development/operations/production-logs.md) の手順で見る。ジョブのキュー、再試行、cron の起動は、Sidekiq の管理画面（`/sidekiq`）で見る。
- いまの記録では気づけないことが、3つある。1つ目は、取得が止まっていることと、遅れていることである。知らせる仕組みが無く、画面の取得日時は値が変わった時刻なので、画面からも分からない。2つ目は、出品が0件で返っていること、3つ目は、通知の送信に失敗したことである。どちらも例外にならないので、ログにしか残らない。
