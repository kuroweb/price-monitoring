# 商品モニタリングの DB

商品モニタリングのテーブル間の関連を確認する開発者向けに、ER図で示す。カラム・インデックス・外部キーとカラムの意味は [backend-db のテーブル文書](../../development/database/backend-db/README.md)、保存の仕方は [内部仕様](internal-spec.md) を参照する。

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
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_results : "1 対 0..多"
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_statuses : "1 対 0..多（サイトごと）"
  product_monitoring_monitors ||--o{ product_monitoring_daily_market_prices : "1 対 0..多"
  product_monitoring_monitors }o..o{ product_monitoring_crawl_results : "外部キーのない条件抽出"
  product_monitoring_excluded_listings |o..o{ product_monitoring_crawl_results : "外部キーのない platform と external_id の照合"
  product_monitoring_excluded_sellers |o..o{ product_monitoring_crawl_results : "外部キーのない platform と seller_id の照合"
```

収集結果は収集設定に、日次相場はモニターに属し、収集設定やモニターを削除すると一緒に消える。モニター・除外した出品・除外する出品者と収集結果のあいだには外部キーが無く、読むときに条件や値で照合する。
