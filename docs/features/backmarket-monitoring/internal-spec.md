# Backmarket モニタリングの内部仕様

Backmarket モニタリングを変更する開発者向けに、取得・保存・通知とジョブの実装、設計方針、失敗の調べ方を示す。

## 設計方針

- 商品モニタリングのコードを参照しない（[コーディング規約](../../development/coding-conventions.md#機能の名前)）ので、プロキシの取得と Discord への送信も自前で持つ。
- 取得間隔は収集設定ごとに持ち、商品モニタリングの収集設定と同じ選択肢・既定値・判定にそろえる（コードは共有しない）。
- 監視の単位は、出品者とモデルの組にする。商品ページを1件ずつ登録する方式は、構成やグレードの数だけ登録が要るので採らない。
- 取得は、出品者ページの一覧が使っている Backmarket の検索 API（`search.backmarket.co.jp`、Algolia 互換）に、出品者とモデルで1回問い合わせる。出品者ページの HTML はモデルで絞れず、全件（数百件・十数ページ）を取る必要がある。
- ブラウザは使わない。Backmarket は Cloudflare のチャレンジで Camoufox・Chromium をほぼ止めるので、Chrome の TLS を真似る curl_cffi（`impersonate="chrome"`）で取得する。

## 取得して保存する流れ

```mermaid
sequenceDiagram
    participant Cron as sidekiq-cron
    participant Sync as SyncJob
    participant Page as 出品者ページ
    participant API as 検索 API
    participant DB as DB
    participant Discord as Discord
    Cron->>Sync: 10分ごとに起動し、取得間隔が経った収集設定だけ（EnqueueSyncJob 経由）
    opt merchant_id が未取得
        Sync->>Page: 出品者ページの HTML を取得
        Sync->>DB: merchant_id を保存
    end
    Sync->>API: merchant_id とモデルで問い合わせ（403 なら別のプロキシで取り直す）
    API-->>Sync: 出品の一覧
    Sync->>DB: 前回と違う出品を保存・消えた出品を在庫0で保存
    Sync->>Discord: 値下がり・入荷の出品を通知
```

取得は、有効な収集設定を収集設定ごとの取得間隔で Sidekiq が定期実行する。画面から手動で取得する操作は無い。取得間隔の選択肢は [外部仕様](external-spec.md#収集設定の取得間隔) のとおりで、定期取得は `config/schedule.yml` の cron で10分ごとに起動するので、取得間隔は10分の倍数に限る（`WatchTarget::CRAWL_INTERVAL_MINUTES`）。商品モニタリングと同じく、時間帯は区切らない。

## 取得

- 収集設定の merchant_id が空のときだけ、出品者ページの HTML の埋め込みデータ（`"merchant_id:<数値>"`）から merchant_id を読んで保存する。出品者ページの URL を変えると空に戻る。
- 検索 API には1回だけ問い合わせる。条件は `merchant_id:<数値> AND (model_clean:"<モデル>" OR ...)`、`hitsPerPage=1000`。同じ商品の別グレードも個別に見るため、`distinct` は付けない。
- 接続は curl_cffi の Python（`CURL_CFFI_PYTHON_COMMAND`）を子プロセスで動かして行い、トップページは開かない。タイムアウトは5秒。2xx 以外、別ホストへの転送、チャレンジのページ（`/testchallengepage`）は止められたとみなし、プロキシを替えて最大10回取得する。プロキシの認証情報は URL エンコードし、環境変数で渡す。
- プロキシは `DYNAMIC_PROXY_LIST_URL` の一覧から1件を選ぶ。一覧は1日キャッシュする。一覧が空なら失敗する。
- 応答の出品（hit）を収集結果の値に変える。件数（`nbHits`）より少ない応答、必須の項目が欠けた出品があれば失敗する。

検索 API には、ブラウザと同じく、ダミーのアプリ ID とキー（`dummy_app_id` / `dummy_key`）と `BM-Search-Domain: search` を送る。本物のキーは Backmarket 側で付く。モデル名は小文字で保存し（`model_clean` が小文字のため）、引用符と `\` を受け付けない（条件式を壊さないため）。

Parser は次のように読む。

| 収集結果の項目 | 検索 API の項目 |
| --- | --- |
| `listing_id` | `listingID` |
| `name` | `title_model` |
| `description` | `sub_title_elements` を ` • ` でつないだもの |
| `grade` | `backbox_grade_label` |
| `price` | `price`（円に丸める） |
| `stock` | `stockRaw` |
| `product_url` | `link_grade_v2.href` |

## 保存

`Crawling::Syncer` は、出品ごとに、その収集設定で最新（`id` が最も大きい）の収集結果と比べ、`WatchResult::COMPARISON_ATTRIBUTES`（商品名・構成・グレード・価格・在庫・商品ページの URL）がすべて同じなら保存しない。前回あって今回の取得に無い出品は、在庫を0にした収集結果を保存する。また現れたときに入荷として扱うためである。

取得が0件のときは何も保存せず、`Watch target <id> returned no listings` を warn で残す。facet 名の変更などで黙って0件になったときに、全出品を在庫0にして、直ったときに全件を入荷として通知するのを防ぐためである。

## 通知

`Notification::ChangeNotifier` が、保存した収集結果と、その出品の前回の収集結果から理由を決め、`Notification::DiscordWebhook` で送る。収集設定に収集結果が1件も無い初回の同期では呼ばない。送信先は `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL`。`https://discord.com/api/webhooks/` で始まらない値や未設定なら送らない。ローカルではリポジトリルートの `.env` に書き、ホストのリポジトリルートで `just up`（[ローカル環境の起動と状態確認](../../development/operations/local-environment.md)）を実行して backend の各コンテナを作り直す。本文は2000文字までに切り詰め、メンションを無効にする。送信の失敗はログに残し、収集結果の保存は取り消さない。

## 取得と通知の失敗の調べ方

取得は、Backmarket が自社の画面のために公開している検索 API に依存する。公式に提供された API ではないので、予告なく変わり得る。取得と通知の失敗は画面に出ない。ローカルではホストのリポジトリルートで `just logs` を実行し、本番では [本番ログの調査](../../development/operations/production-logs.md) の手順で、次の文字列を検索する。

| 症状 | ログの文字列 | 考えられる原因 |
| --- | --- | --- |
| 取得が毎回失敗する | `BackmarketMonitoring::Crawling::SyncJob` の失敗、`Backmarket returned` | 検索 API の受け方の変更（ダミーの認証情報やヘッダーを受け付けない）、Cloudflare の強化、プロキシの枯渇 |
| 収集結果が増えない | `returned no listings` | facet 名（`merchant_id`・`model_clean`）の変更、モデル名の変更、出品者がモデルをすべて取り下げた |
| 取得はできるが失敗する | `Search response`、`Unparsable` | 応答の項目名（`listingID`・`stockRaw` など）の変更 |
| 通知が届かない | `Discord notification failed` | Webhook の削除、Discord の障害 |

出品者ページで同じ出品者・モデルの一覧を開き、出品があるのに 0 件が続くなら、検索 API の変更を疑う。

## コードとジョブの構成

コードは `BackmarketMonitoring::Crawling`（取得と保存）と `BackmarketMonitoring::Notification`（通知）に置く。

| クラス | 役割 |
| --- | --- |
| `Crawling::EnqueueSyncJob` | 定期取得の起点。取得間隔が経った収集設定に `SyncJob` を積む |
| `Crawling::SyncJob` | 1つの収集設定の取得と保存を `Syncer` に任せる |
| `Crawling::Syncer` | merchant_id の取得、問い合わせ、保存、通知の呼び出しを順に行う |
| `Crawling::MerchantIdFetcher` | 出品者ページから merchant_id を読む |
| `Crawling::Crawler` | 検索 API に問い合わせる |
| `Crawling::Parser` | 応答を収集結果の値に変える |
| `Crawling::Client` | curl_cffi で1回取得する |
| `Crawling::Proxy` | プロキシを1件選ぶ |
| `Notification::ChangeNotifier` | 通知の理由を決めて送る |
| `Notification::DiscordWebhook` | Discord に送る |

`config/schedule.yml` の `backmarket_monitoring_enqueue_sync_job` が、10分ごとに `BackmarketMonitoring::Crawling::EnqueueSyncJob` を積む。EnqueueSyncJob は、有効な収集設定のうち、最後に同期ジョブを積んだ時刻（`crawl_enqueued_at`）から取得間隔（`crawl_interval_minutes`）が経ったものだけに `BackmarketMonitoring::Crawling::SyncJob` を積み、時刻を更新する。時刻の更新では収集設定の `updated_at` を進めない。EnqueueSyncJob は同期ジョブと同じプロセスで待たされることがあるので、経過は実行時刻でなく sidekiq-cron の `date_as_argument` が渡す積んだ時刻で判定し、cron の起動の揺れとして5分を許す。どちらも `config/sidekiq/crawl_process.yml` のプロセスが処理する。SyncJob は `Crawling::Syncer` を呼び、30分を上限とし、失敗すると3回まで再試行する。同じ収集設定の SyncJob は重ねて実行しない。削除された収集設定はスキップする。
