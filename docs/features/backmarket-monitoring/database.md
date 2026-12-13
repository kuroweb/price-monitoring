# Backmarket モニタリングの DB

Backmarket モニタリングのテーブル間の関連を確認する開発者向けに、ER図で示す。カラム・インデックス・外部キーとカラムの意味は [backend-db のテーブル文書](../../development/database/backend-db/README.md)、保存の仕方は [内部仕様](internal-spec.md) を参照する。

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
