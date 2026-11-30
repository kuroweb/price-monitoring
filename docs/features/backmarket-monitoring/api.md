# Backmarket モニタリングの API

呼び出し側がエンドポイントの項目と JSON を引くための契約である。外部仕様にも、内部仕様の実装解説にも混ぜない。

日時は ISO 8601 の文字列。エラーは `{ "error": { "code", "message", "details" } }` で返す。

## `GET /api/v1/backmarket_monitoring/watch_targets`

監視対象を id の新しい順に返す。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| watch_targets | array | 監視対象 |
| watch_targets[].id | integer | 監視対象の id |
| watch_targets[].name | string | 名前 |
| watch_targets[].url | string | 商品ページの URL |
| watch_targets[].enabled | boolean | 取得を定期実行するか |
| watch_targets[].created_at | string | 作成日時 |
| watch_targets[].updated_at | string | 更新日時 |

```json
{
  "watch_targets": [
    {
      "id": 1,
      "name": "MacBook Air M2",
      "url": "https://www.backmarket.co.jp/ja-jp/p/macbook-air-13-6-inch-2022/f50eb5c8-ec88-45ac-8e81-07ce06216a88",
      "enabled": true,
      "created_at": "2026-12-01T09:00:00.000+09:00",
      "updated_at": "2026-12-01T09:00:00.000+09:00"
    }
  ]
}
```

## `POST /api/v1/backmarket_monitoring/watch_targets`

監視対象を保存し、保存した監視対象を返す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| body | name | string | 必須 | 名前 |
| body | url | string | 必須 | 商品ページの URL |
| body | enabled | boolean | 任意 | 省略時は true |

```json
{
  "name": "MacBook Air M2",
  "url": "https://www.backmarket.co.jp/ja-jp/p/macbook-air-13-6-inch-2022/f50eb5c8-ec88-45ac-8e81-07ce06216a88",
  "enabled": true
}
```

**200** は `GET /api/v1/backmarket_monitoring/watch_targets` の `watch_targets[]` と同じ項目の1件。

**400** は名前か URL が空のとき。

## `PUT /api/v1/backmarket_monitoring/watch_targets/{id}`

監視対象を更新し、更新した監視対象を返す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 監視対象の id |
| body | name | string | 任意 | 名前 |
| body | url | string | 任意 | 商品ページの URL |
| body | enabled | boolean | 任意 | 取得を定期実行するか |

**200** は `POST` と同じ。**400** は名前か URL を空にしたとき。**404** は監視対象が無いとき。

## `DELETE /api/v1/backmarket_monitoring/watch_targets/{id}`

監視対象と、その取得結果を削除する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 監視対象の id |

**200** は空のオブジェクト `{}`。**404** は監視対象が無いとき。

## `GET /api/v1/backmarket_monitoring/watch_results`

監視対象ごとに、`crawled_at` の新しい順に取得結果を最大5件返す。監視対象は id の新しい順で、取得結果が無い監視対象は含めない。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| watch_result_sections | array | 監視対象ごとの取得結果 |
| watch_result_sections[].watch_target_id | integer | 監視対象の id |
| watch_result_sections[].watch_target_name | string | 監視対象の名前 |
| watch_result_sections[].url | string | 監視対象の商品ページの URL |
| watch_result_sections[].watch_results | array | 取得結果 |
| watch_result_sections[].watch_results[].name | string | 商品名 |
| watch_result_sections[].watch_results[].price | integer または null | 価格（円）。在庫切れは null |
| watch_result_sections[].watch_results[].condition | string または null | グレード。`Aグレード` など |
| watch_result_sections[].watch_results[].memory | string または null | メモリ。在庫切れは null |
| watch_result_sections[].watch_results[].storage | string または null | ストレージ。在庫切れは null |
| watch_result_sections[].watch_results[].cpu | string または null | CPU。在庫切れは null |
| watch_result_sections[].watch_results[].stock_status | string | `in_stock` または `out_of_stock` |
| watch_result_sections[].watch_results[].crawled_at | string | 取得日時 |

```json
{
  "watch_result_sections": [
    {
      "watch_target_id": 1,
      "watch_target_name": "MacBook Air M2",
      "url": "https://www.backmarket.co.jp/ja-jp/p/macbook-air-13-6-inch-2022/f50eb5c8-ec88-45ac-8e81-07ce06216a88",
      "watch_results": [
        {
          "name": "MacBook Air 13 インチ (2022) - Apple M2 8-コア と 8-コア GPU - 16GB RAM - SSD 256GB",
          "price": 100000,
          "condition": "Aグレード",
          "memory": "16 GB",
          "storage": "256 GB",
          "cpu": "Apple M2 8-コア",
          "stock_status": "in_stock",
          "crawled_at": "2026-12-01T09:15:00.000+09:00"
        }
      ]
    }
  ]
}
```
