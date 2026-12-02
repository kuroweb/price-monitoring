# Backmarket モニタリングの DB

Backmarket モニタリングのテーブル間の関連を確認する開発者向けに、ER 図で示す。物理定義は [schema.rb](../../../volumes/backend/db/schema.rb)、カラムの意味は [テーブル定義](../../development/database/tables.md)、保存の仕方は [内部仕様](internal-spec.md) を参照する。

## アソシエーション

```mermaid
erDiagram
  backmarket_monitoring_watch_targets {
    bigint id PK
    string seller_url
    int merchant_id
    json models
  }
  backmarket_monitoring_watch_results {
    bigint id PK
    bigint watch_target_id FK
    bigint listing_id
    datetime crawled_at
  }
  backmarket_monitoring_watch_targets ||--o{ backmarket_monitoring_watch_results : "1 対 0..多"
```

収集結果は、収集設定と出品（`listing_id`）の組ごとに履歴として並ぶ。出品の最新の値は、その組で `id` が最も大きい行。収集設定を削除すると、その収集結果も消える。
