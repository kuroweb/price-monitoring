# Backmarket モニタリングの API

呼び出し側がエンドポイントの項目と JSON を引くための契約である。外部仕様にも、内部仕様の実装解説にも混ぜない。

日時は ISO 8601 の文字列。エラーは `{ "error": { "code", "message", "details" } }` で返す。

## `GET /api/v1/backmarket_monitoring/watch_targets`

収集設定を id の新しい順に返す。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| watch_targets | array | 収集設定 |
| watch_targets[].id | integer | 収集設定の id |
| watch_targets[].name | string | 名前 |
| watch_targets[].seller_url | string | 出品者ページの URL |
| watch_targets[].merchant_id | integer または null | 出品者の数値 ID。初回の同期で読むまでは null |
| watch_targets[].models | string の配列 | モデル。小文字 |
| watch_targets[].enabled | boolean | 取得を定期実行するか |
| watch_targets[].crawl_interval_minutes | integer | 定期取得の取得間隔（分） |
| watch_targets[].crawl_enqueued_at | string または null | 定期取得で最後に同期ジョブを積んだ日時。まだ積んでいないときは null |
| watch_targets[].created_at | string | 作成日時 |
| watch_targets[].updated_at | string | 更新日時 |

```json
{
  "watch_targets": [
    {
      "id": 1,
      "name": "Likewize Mac",
      "seller_url": "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc",
      "merchant_id": 14,
      "models": ["mac studio", "mac mini"],
      "enabled": true,
      "crawl_interval_minutes": 10,
      "crawl_enqueued_at": "2026-12-01T09:10:00.000+09:00",
      "created_at": "2026-12-01T09:00:00.000+09:00",
      "updated_at": "2026-12-01T09:15:00.000+09:00"
    }
  ]
}
```

## `POST /api/v1/backmarket_monitoring/watch_targets`

収集設定を保存し、保存した収集設定を返す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| body | name | string | 必須 | 名前 |
| body | seller_url | string | 必須 | 出品者ページの URL（`https://www.backmarket.co.jp/ja-jp/s/<出品者>/<UUID>`）。`?` と `#` 以降は保存しない |
| body | models | string の配列 | 必須 | モデル。1〜20件、各100文字以内、`"` と `\` は不可。小文字にし、重複を除いて保存する |
| body | enabled | boolean | 任意 | 省略時は true |
| body | crawl_interval_minutes | integer | 任意 | 10・20・30・40・50・60・120・180・240・360・480・720・1440 のいずれか。省略時は 10 |

```json
{
  "name": "Likewize Mac",
  "seller_url": "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc",
  "models": ["Mac Studio", "Mac mini"],
  "enabled": true,
  "crawl_interval_minutes": 10
}
```

**200** は `GET /api/v1/backmarket_monitoring/watch_targets` の `watch_targets[]` と同じ項目の1件。

**400** は名前が空、出品者ページ以外の URL、モデルが空か不正、取得間隔が選択肢に無いとき。

## `PUT /api/v1/backmarket_monitoring/watch_targets/{id}`

収集設定を更新し、更新した収集設定を返す。出品者ページの URL を変えると `merchant_id` は null に戻り、次の同期で読み直す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 収集設定の id |
| body | name | string | 任意 | 名前 |
| body | seller_url | string | 任意 | 出品者ページの URL |
| body | models | string の配列 | 任意 | モデル |
| body | enabled | boolean | 任意 | 取得を定期実行するか |
| body | crawl_interval_minutes | integer | 任意 | 取得間隔（分）。`POST` と同じ選択肢 |

**200** は `POST` と同じ。**400** は `POST` と同じ条件。**404** は収集設定が無いとき。

## `DELETE /api/v1/backmarket_monitoring/watch_targets/{id}`

収集設定と、その収集結果を削除する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 収集設定の id |

**200** は空のオブジェクト `{}`。**404** は収集設定が無いとき。

## `GET /api/v1/backmarket_monitoring/watch_results`

収集設定ごとに、在庫のある出品の最新の収集結果を、価格の安い順に返す。収集設定は id の新しい順で、在庫のある出品が無い収集設定は含めない。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| watch_result_sections | array | 収集設定ごとの収集結果 |
| watch_result_sections[].watch_target_id | integer | 収集設定の id |
| watch_result_sections[].watch_target_name | string | 収集設定の名前 |
| watch_result_sections[].seller_url | string | 出品者ページの URL |
| watch_result_sections[].watch_results | array | 出品ごとの最新の収集結果 |
| watch_result_sections[].watch_results[].listing_id | integer | 出品の ID |
| watch_result_sections[].watch_results[].name | string | 商品名 |
| watch_result_sections[].watch_results[].description | string または null | 構成（CPU・容量・メモリなど） |
| watch_result_sections[].watch_results[].grade | string または null | グレード。`Aグレード` など |
| watch_result_sections[].watch_results[].price | integer | 価格（円） |
| watch_result_sections[].watch_results[].stock | integer | 在庫 |
| watch_result_sections[].watch_results[].product_url | string | 出品の商品ページの URL |
| watch_result_sections[].watch_results[].crawled_at | string | 取得日時 |

```json
{
  "watch_result_sections": [
    {
      "watch_target_id": 1,
      "watch_target_name": "Likewize Mac",
      "seller_url": "https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc",
      "watch_results": [
        {
          "listing_id": 339270,
          "name": "Mac Studio (M1 series)",
          "description": "Apple M1 Max 10-コア - 24-コア GPU • 1000 GB • RAM 32GB",
          "grade": "Aグレード",
          "price": 190000,
          "stock": 4,
          "product_url": "https://www.backmarket.co.jp/ja-jp/p/mac-studio-m-1-max-3-2-ghz-1000-gb-ram-32-gb/60ba5edd-7dca-4497-84cb-2c8526e60aab?l=10",
          "crawled_at": "2026-12-01T09:15:00.000+09:00"
        }
      ]
    }
  ]
}
```
