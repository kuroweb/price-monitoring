# Backmarket モニタリングの内部仕様

取得、保存、通知、ジョブの仕組みと設計方針を書く。画面と通知から見える規則は[外部仕様](external-spec.md)、テーブル間の関連は[DB](database.md)、テーブル定義は[テーブル定義](../../development/database/tables.md)、エンドポイントの項目は[API](api.md)を参照する。

## 設計方針

- コードは `BackmarketMonitoring::` の名前空間、テーブルは `backmarket_monitoring_` で始める。商品モニタリング（`ProductMonitoring::`）のコードを参照せず、プロキシの取得と Discord への送信も自前で持つ。
- ブラウザは使わない。Backmarket は Cloudflare のチャレンジで Camoufox・Chromium をほぼ止めるので、Chrome の TLS を真似る curl_cffi（`impersonate="chrome"`）で HTML を取得する。
- 商品ページはハイドレーション後にスペックの要素を消すので、サーバーが返した HTML を Nokogiri で読む。

## 取得して保存する流れ

```mermaid
sequenceDiagram
    participant Cron as sidekiq-cron
    participant Enqueue as EnqueueSyncJob
    participant Sync as SyncJob
    participant Site as Backmarket
    participant DB as DB
    participant Discord as Discord
    Cron->>Enqueue: 8〜23時台の15分ごと
    Enqueue->>Sync: 有効な監視対象ごとに投入
    Sync->>Site: プロキシ経由でトップ、続けて商品ページを取得
    Site-->>Sync: HTML（403 なら別のプロキシで取得し直す）
    Sync->>DB: 前回と違えば取得結果を保存
    Sync->>Discord: 値下がり・在庫復活なら通知
```

`config/schedule.yml` の `backmarket_monitoring_enqueue_sync_job` が `BackmarketMonitoring::Crawling::EnqueueSyncJob` を積み、有効な監視対象ごとに `BackmarketMonitoring::Crawling::SyncJob` を積む。どちらも `config/sidekiq/crawl_process.yml` のプロセスが処理する。SyncJob は `Crawling::Syncer` を呼び、30分を上限とし、失敗すると3回まで再試行する。同じ監視対象の SyncJob は重ねて実行しない。削除された監視対象はスキップする。

## 取得

| クラス | 役割 |
| --- | --- |
| `Crawling::Proxy` | `DYNAMIC_PROXY_LIST_URL` の一覧から1件を選ぶ。一覧は1日キャッシュする。一覧が空なら失敗する |
| `Crawling::Client` | curl_cffi の Python（`CURL_CFFI_PYTHON_COMMAND`）を子プロセスで動かす。1つのセッションでトップ（`/ja-jp`）を開いてから商品ページを開き、状態コード・最終 URL・本文を返す。プロキシの認証情報は環境変数で渡し、プロセスの引数に出さない |
| `Crawling::Crawler` | URL が `https://www.backmarket.co.jp` の商品ページかを確かめてから取得する。2xx 以外、別ホストへの転送、チャレンジのページ（`/testchallengepage`）は止められたとみなし、プロキシを替えて最大10回取得する。プロキシの約6割が止められる（2026-12 時点） |
| `Crawling::Parser` | HTML から取得結果の値を読む |

Parser は次のように読む。

| 項目 | 読み方 |
| --- | --- |
| 在庫状態 | `[data-test="out-of-stock-product"]` があれば在庫切れ。なければ JSON-LD の `Product` の `offers.availability` が `InStock` なら在庫あり。どちらも無いページは失敗する |
| 商品名 | JSON-LD の `Product` の `name`。在庫切れのページは JSON-LD を持たないので `h1` |
| 価格 | 在庫ありのときだけ、JSON-LD の `offers.price` |
| グレード | `span.body-1-bold` のうち `A・B・Cグレード` の文字のもの。選択中のグレードだけが太字になる |
| メモリ・ストレージ・CPU | 在庫ありのときだけ、スペックの `dt`（`メモリ`・`容量 (GB)`・`CPU`）の次の `dd` |

## 保存

`Crawling::Syncer` は、取得した値を前回（`crawled_at` が最も新しい）の取得結果と比べ、`WatchResult::COMPARISON_ATTRIBUTES`（名前・価格・グレード・メモリ・ストレージ・CPU・在庫状態）がすべて同じなら保存しない。在庫ありで価格・グレード・スペックのどれかが空なら、モデルの検証で失敗し、保存も通知もしない。

## 通知

`Notification::ChangeNotifier` が、保存した取得結果と前回の取得結果から理由を決め、`Notification::DiscordWebhook` で送る。送信先は `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL`。`https://discord.com/api/webhooks/` で始まらない値や未設定なら送らない。本文は2000文字までに切り詰め、メンションを無効にする。送信の失敗はログに残し、取得結果の保存は取り消さない。
