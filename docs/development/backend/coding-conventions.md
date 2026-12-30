# backend のコーディング規約

## レイヤー

| レイヤー | 書くもの | 書かないもの（置くレイヤー） |
| --- | --- | --- |
| controller | パラメータの受け取り、対象の読み込み（`find`）、service の呼び出し、job の投入、1つの model への単純な読み取り（`order` など）、応答の組み立て。OIDC のログイン・ログアウトとトークンの更新 | 入力の検証と正規化（service の Writer）、複数の条件を組み合わせる読み取りと集計（service）、トランザクション（service） |
| model | 関連、scope、属性の既定値、DB の制約に対応する `validates`（`presence` など） | 入力の形式・上限・選択肢の検証と正規化（service の Writer）、表示用の整形（controller）、業務の手順（service） |
| service | 業務の手順。入力の検証・正規化と保存、条件の判定、複数の条件を組み合わせる読み取り、外部サイトからの取得と保存、通知の送信、集計 | HTTP の入出力とセッション（controller）、非同期実行の設定（job） |
| job | 非同期実行の入口。対象を読み直して service を呼ぶ。定期起動では、対象を選んで対象ごとの job を積む | 取得・保存・通知・集計の処理の本体（service） |

API の controller は認証も認可もしない。

## 呼び出しの向き

```mermaid
flowchart LR
  controller --> service
  controller --> model
  controller --> job
  job --> service
  service --> model
  service --> job
```

controller・job が service を呼び、service が model を読み書きする。service は、取得の続きを非同期にするときだけ job を積む。model からほかのレイヤーは呼ばない。

## 置き場所と名前

| 種類 | 置き場所 | 名前 |
| --- | --- | --- |
| API の controller | `app/controllers/api/v1/<機能>/` | `Api::V1::<機能>::<リソースの複数形>Controller`。リソースごとに1つ置き、`Api::ApplicationController` を継承する |
| OIDC のログインの controller | `app/controllers/` | `SessionsController`。`ApplicationController` を継承し、トークンの扱いは concern の `OidcTokenControl` に置く |
| model | `app/models/<機能>/` | `<機能>::<モデル>` |
| 入力の検証と保存 | `app/services/<機能>/<モデル>/` | `<機能>::<モデル>::Writer` |
| 条件の判定 | `app/services/<機能>/<モデル>/` | `<機能>::<モデル>::Matcher` |
| 複数の条件を組み合わせる読み取り | `app/services/<機能>/search/` | `<機能>::Search::<読み取るもの>` |
| 外部サイトからの取得と保存 | `app/services/<機能>/crawling/` | `<機能>::Crawling::` の下で、取得を `Crawler`、応答の解析を `Parser`、保存を `Syncer`、接続を `Client`・`Proxy` に分ける |
| 通知の送信 | `app/services/<機能>/notification/` | `<機能>::Notification::<通知するもの>Notifier`。送信先への接続は `DiscordWebhook` に分ける |
| 集計 | `app/services/<機能>/aggregation/` | `<機能>::Aggregation::<集計するもの>` |
| job | `app/sidekiq/<機能>/` | 呼ぶ service と同じ名前空間に `<処理>Job` で置く。定期起動で対象ごとの job を積む job は `Enqueue<積む job>` にする |

- 手順を一つ持つ service は、クラスメソッドの `call` を入口にし、`new(...).call` に委ねる。
- job は `Sidekiq::Job` を include して書く。ActiveJob（`app/jobs`）は使わない。

## controller

- パラメータは `params.permit`・`params.expect` で受け取る。ただし、不正な型を 400 で拒む検索・絞り込みの条件と、登録・更新で保存する条件（必須語・除外語・価格の下限と上限）は、`params` から直接読んでよい。`permit` は不正な型の値を黙って落とし、条件なしの 200 になるためである。
- 応答は `render json:` に、model や service の結果を `as_json` で組み立てて渡す。jbuilder のビューは使わない。

## job

- queue は job ごとに分け、名前はクラス名を snake_case にして `Crawling`・`Notification`・`Aggregation` の段を除いて作る（`ProductMonitoring::Crawling::Mercari::ListPage::SyncJob` なら `product_monitoring_mercari_list_page_sync_job`、`BackmarketMonitoring::Crawling::SyncJob` なら `backmarket_monitoring_sync_job`）。Sidekiq のダッシュボードや Datadog で job を見分けるためである。queue を足したら、処理するプロセスの `config/sidekiq/*.yml` にも足す。
- queue・再試行の回数・重ねて実行しない設定（`lock`）は `sidekiq_options` に書く。
- 外部サイトへ取りに行く job には実行時間の上限を付け、`perform` の中の `Timeout.timeout` に書く。集計・通知の job と、job を積むだけの job には付けない。
- 引数には id など JSON にできる値だけを渡し、`perform` で対象を読み直す。対象が消えていたら何もせずに終える。

## エラー処理

- 入力が不正なとき、Writer は利用者に見せる日本語の文言を付けて `ArgumentError` を投げる。controller は `rescue_from ArgumentError` で、その文言を 400 の応答に入れる。
- それ以外の例外は `Api::ApplicationController` の `rescue_from` に任せる。`ActiveRecord::RecordInvalid` は 400、`ActiveRecord::RecordNotUnique` は 409、`ActiveRecord::RecordNotFound` は 404、ほかの例外は BugSnag に送って 503 を返す。

## request spec

- レスポンスの後に `assert_schema_conform(<ステータス>)` を呼び、リクエストとレスポンスを OpenAPI で検証する。
- 不正な入力を送って 400 を確かめる spec は、リクエストの検証で先に落ちるので、`assert_response_schema_confirm(<ステータス>)` でレスポンスだけ検証する。

## 代表コード

レイヤーの書き分けや置き場所に迷ったら、次のコードを見本にできる。

| 何の例か | ファイル |
| --- | --- |
| パラメータを受け取り、Writer を呼んで応答を返すだけの controller | [`excluded_sellers_controller.rb`](../../../volumes/backend/app/controllers/api/v1/product_monitoring/excluded_sellers_controller.rb) |
| OIDC のトークンの更新を controller の concern に置く | [`oidc_token_control.rb`](../../../volumes/backend/app/controllers/concerns/oidc_token_control.rb) |
| 関連・既定値・DB の制約に対応する `validates` だけを持つ model | [`crawl_setting.rb`](../../../volumes/backend/app/models/product_monitoring/crawl_setting.rb) |
| 入力の検証と正規化をまとめ、条件外の収集結果の削除と同じトランザクションで保存する Writer | [`crawl_setting/writer.rb`](../../../volumes/backend/app/services/product_monitoring/crawl_setting/writer.rb) |
| 取得・保存・通知の手順を持つ service | [`crawling/syncer.rb`](../../../volumes/backend/app/services/backmarket_monitoring/crawling/syncer.rb) |
| 対象を読み直して service を呼ぶだけの job | [`crawling/sync_job.rb`](../../../volumes/backend/app/sidekiq/backmarket_monitoring/crawling/sync_job.rb) |
