# Backmarket モニタリングの DB

Backmarket モニタリングのテーブルを確認する開発者向けに、この機能のテーブルと、テーブル間の関連を示す。

## テーブル

- [`backmarket_monitoring_watch_targets`](../../development/database/schema/backend-db/backmarket_monitoring_watch_targets.md)
- [`backmarket_monitoring_watch_results`](../../development/database/schema/backend-db/backmarket_monitoring_watch_results.md)

## アソシエーション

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
