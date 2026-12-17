# Backmarket モニタリングの DB

Backmarket モニタリングのテーブルを確認する開発者向けに、この機能のテーブルと、テーブル間の関連を示す。

## テーブル

リンクは、DB から生成したスキーマのうち、そのテーブルの定義へ移る。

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
    bigint listing_id
  }
  backmarket_monitoring_watch_targets ||--o{ backmarket_monitoring_watch_results : "1 対 0..多"
```

収集結果は、収集設定と出品（`listing_id`）の組ごとに履歴として並ぶ。収集設定を削除すると、その収集結果も消える。
