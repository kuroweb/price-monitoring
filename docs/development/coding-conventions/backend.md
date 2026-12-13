# backend のコーディング規約

backend（BFF と batch）のコードを書く開発者と AI エージェント向けに、置き場所・名前、controller・job の書き方、エラー処理の決まりを定める。

どの層に何を書くかは [backend の層の責務](../backend/architecture.md) を参照する。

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

- パラメータは `params.permit`・`params.expect` で受け取る。
- 応答は `render json:` に、model や service の結果を `as_json` で組み立てて渡す。jbuilder のビューは使わない。

## job

- queue は job ごとに分け、名前はクラス名を snake_case にして `Crawling`・`Notification`・`Aggregation` の段を除いて作る（`ProductMonitoring::Crawling::Mercari::ListPage::SyncJob` なら `product_monitoring_mercari_list_page_sync_job`、`BackmarketMonitoring::Crawling::SyncJob` なら `backmarket_monitoring_sync_job`）。Sidekiq のダッシュボードや Datadog で job を見分けるためである。queue を足したら、処理するプロセスの `config/sidekiq/*.yml` にも足す。
- queue・再試行の回数・重ねて実行しない設定（`lock`）は `sidekiq_options` に、実行時間の上限は `perform` の中の `Timeout.timeout` に書く。
- 引数には id など JSON にできる値だけを渡し、`perform` で対象を読み直す。対象が消えていたら何もせずに終える。

## エラー処理

- 入力が不正なとき、Writer は利用者に見せる日本語の文言を付けて `ArgumentError` を投げる。controller は `rescue_from ArgumentError` で、その文言を 400 の応答に入れる。
- それ以外の例外は `Api::ApplicationController` の `rescue_from` に任せる。`ActiveRecord::RecordInvalid` は 400、`ActiveRecord::RecordNotUnique` は 409、`ActiveRecord::RecordNotFound` は 404、ほかの例外は BugSnag に送って 503 を返す。
