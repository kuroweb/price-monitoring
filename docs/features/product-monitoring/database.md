# 商品モニタリングの DB

商品モニタリングのテーブルを確認する開発者向けに、この機能のテーブルと、テーブル間の関連を示す。

## テーブル

| テーブル | 持つもの | 用途 |
| --- | --- | --- |
| [`product_monitoring_crawl_settings`](../../development/database/schema/backend-db/product_monitoring_crawl_settings.md) | 収集設定 | 利用者が画面で登録する。取得が、取得先と保存条件として読む |
| [`product_monitoring_crawl_statuses`](../../development/database/schema/backend-db/product_monitoring_crawl_statuses.md) | 取得の状況 | 取得が、サイトごとの成功と失敗を記録する。収集設定の画面と、取得の失敗の通知が読む |
| [`product_monitoring_crawl_results`](../../development/database/schema/backend-db/product_monitoring_crawl_results.md) | 収集結果 | 取得が保存する。画面、通知、日次相場の集計が読む |
| [`product_monitoring_excluded_listings`](../../development/database/schema/backend-db/product_monitoring_excluded_listings.md) | 除外した出品 | 利用者が収集結果のカードから登録する。収集結果を読むときに照合する |
| [`product_monitoring_excluded_sellers`](../../development/database/schema/backend-db/product_monitoring_excluded_sellers.md) | 除外する出品者 | 利用者が登録する。収集結果を読むときに照合する |
| [`product_monitoring_monitors`](../../development/database/schema/backend-db/product_monitoring_monitors.md) | モニター | 利用者が画面で登録する。画面、通知、日次相場の集計が、抽出条件として読む |
| [`product_monitoring_daily_market_prices`](../../development/database/schema/backend-db/product_monitoring_daily_market_prices.md) | 日次相場 | 日次相場の集計が保存する。モニターの一覧と詳細が読む |

## アソシエーション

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
  product_monitoring_excluded_listings {
    bigint id PK
    string platform
    string external_id
  }
  product_monitoring_excluded_sellers {
    bigint id PK
    string platform
    string seller_id
  }
  product_monitoring_monitors {
    bigint id PK
  }
  product_monitoring_daily_market_prices {
    bigint id PK
    bigint monitor_id FK
  }
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_results : "has many"
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_statuses : "has many (per platform)"
  product_monitoring_monitors ||--o{ product_monitoring_daily_market_prices : "has many"
  product_monitoring_monitors }o..o{ product_monitoring_crawl_results : "外部キーのない条件抽出"
  product_monitoring_excluded_listings |o..o{ product_monitoring_crawl_results : "外部キーのない platform と external_id の照合"
  product_monitoring_excluded_sellers |o..o{ product_monitoring_crawl_results : "外部キーのない platform と seller_id の照合"
```
