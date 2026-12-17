# Backmarket モニタリングの DB

Backmarket モニタリングのテーブルを確認する開発者向けに、この機能のテーブルと、テーブル間の関連を示す。

## テーブル

| テーブル | 持つもの | 用途 |
| --- | --- | --- |
| [`backmarket_monitoring_watch_targets`](../../development/database/schema/backend-db/backmarket_monitoring_watch_targets.md) | 収集設定 | 利用者が画面で登録する。定期取得が、取得先として読む |
| [`backmarket_monitoring_watch_results`](../../development/database/schema/backend-db/backmarket_monitoring_watch_results.md) | 収集結果 | 定期取得が保存する。収集結果の画面と、変化通知の判定が読む |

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
