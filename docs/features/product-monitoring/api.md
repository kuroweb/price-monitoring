# 商品モニタリングの API

呼び出し側がエンドポイントの項目と JSON を引くための定義である。外部仕様にも、内部仕様の実装解説にも混ぜない。

日時は ISO 8601 の文字列、日付は `YYYY-MM-DD`。レスポンスに `last_lowest_signature` と `newest_notified_until` は含まれない。

## `GET /api/v1/product_monitoring/crawl_settings`

保存済みの収集設定を id の新しい順に返す。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| crawl_settings | array | 収集設定 |
| crawl_settings[].id | integer | 収集設定の id |
| crawl_settings[].name | string | 名前。1〜255文字 |
| crawl_settings[].enabled | boolean | 取得を定期実行するか |
| crawl_settings[].crawl_interval_minutes | integer | 定期取得の取得間隔（分） |
| crawl_settings[].search_keyword | string または null | 検索ワード。無いときは null |
| crawl_settings[].platforms | string の配列 | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` |
| crawl_settings[].search_urls | string の配列 | 検索結果URL |
| crawl_settings[].required_keywords | string の配列 | 必須語 |
| crawl_settings[].negative_keywords | string の配列 | 除外語 |
| crawl_settings[].min_price | integer または null | 価格の下限。下限なしは null |
| crawl_settings[].max_price | integer または null | 価格の上限。上限なしは null |
| crawl_settings[].created_at | string | 作成日時。ISO 8601 |
| crawl_settings[].updated_at | string | 更新日時。ISO 8601 |
| crawl_settings[].crawl_enqueued_at | string または null | 定期取得で最後に一覧ジョブを積んだ日時。ISO 8601。まだ積んでいないときは null |

```json
{
  "crawl_settings": [
    {
      "id": 1,
      "name": "phone",
      "enabled": true,
      "crawl_interval_minutes": 60,
      "search_keyword": "phone",
      "platforms": [
        "mercari"
      ],
      "search_urls": [
        "https://jp.mercari.com/search?keyword=phone"
      ],
      "required_keywords": [
        "phone"
      ],
      "negative_keywords": [
        "case"
      ],
      "min_price": 1000,
      "max_price": 50000,
      "created_at": "2026-11-20T09:00:00.000+09:00",
      "updated_at": "2026-11-20T09:00:00.000+09:00",
      "crawl_enqueued_at": "2026-12-01T10:00:00.000+09:00"
    }
  ]
}
```

## `POST /api/v1/product_monitoring/crawl_settings`

収集設定を検証して保存し、保存した収集設定を返す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| body | name | string | 必須 | 名前。1〜255文字 |
| body | enabled | boolean | 任意 | 省略時は false |
| body | crawl_interval_minutes | integer | 任意 | 10・20・30・40・50・60・120・180・240・360・480・720・1440 のいずれか。省略時は 10 |
| body | search_keyword | string または null | 任意 | 255文字以内。検索ワードとサイトは両方指定するか両方空 |
| body | platforms | string の配列 | 任意 | 省略時は空。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` |
| body | search_urls | string の配列 | 任意 | 省略時は空。5件まで、1件2048バイトまで。検索ワードとサイトが空なら1件以上必要 |
| body | required_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | negative_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | min_price | integer または null | 任意 | 0以上2147483647以下。省略または null は下限なし |
| body | max_price | integer または null | 任意 | 0以上2147483647以下。省略または null は上限なし。下限以下にはできない |

```json
{
  "name": "phone",
  "enabled": true,
  "crawl_interval_minutes": 60,
  "search_keyword": "phone",
  "platforms": [
    "mercari"
  ],
  "search_urls": [
    "https://jp.mercari.com/search?keyword=phone"
  ],
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000
}
```

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| id | integer | 収集設定の id |
| name | string | 名前。1〜255文字 |
| enabled | boolean | 取得を定期実行するか |
| crawl_interval_minutes | integer | 定期取得の取得間隔（分） |
| search_keyword | string または null | 検索ワード。無いときは null |
| platforms | string の配列 | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` |
| search_urls | string の配列 | 検索結果URL |
| required_keywords | string の配列 | 必須語 |
| negative_keywords | string の配列 | 除外語 |
| min_price | integer または null | 価格の下限。下限なしは null |
| max_price | integer または null | 価格の上限。上限なしは null |
| created_at | string | 作成日時。ISO 8601 |
| updated_at | string | 更新日時。ISO 8601 |
| crawl_enqueued_at | string または null | 定期取得で最後に一覧ジョブを積んだ日時。ISO 8601。まだ積んでいないときは null |

```json
{
  "id": 1,
  "name": "phone",
  "enabled": true,
  "crawl_interval_minutes": 60,
  "search_keyword": "phone",
  "platforms": [
    "mercari"
  ],
  "search_urls": [
    "https://jp.mercari.com/search?keyword=phone"
  ],
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000,
  "created_at": "2026-11-20T09:00:00.000+09:00",
  "updated_at": "2026-11-20T09:00:00.000+09:00",
  "crawl_enqueued_at": "2026-12-01T10:00:00.000+09:00"
}
```

**400**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | 名前が1〜255文字でない、価格が0以上2147483647以下の整数でない、最低価格が最高価格より高い、語句が文字列でないか255文字を超えるか51件以上、有効状態が true でも false でもない、ときの文言。またはサイトの値が取り得る値以外、検索結果URLが5件超・2048バイト超・重複・HTTPSの検索URLでない、ホストまたはパスが非対応、クエリが必要、検索ワードとサイトの片方だけ、検索手段が一つもない、Yahoo!フリマの検索ワードが空または `/` と制御文字を含む、イオシスの `t=g`、じゃんぱらの `KEYWORDS` が空、ときの文言 |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "名前は1〜255文字で入力してください",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/crawl_settings/:id`

id で指定した収集設定を返す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 収集設定の id |

```
/api/v1/product_monitoring/crawl_settings/1
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| id | integer | 収集設定の id |
| name | string | 名前。1〜255文字 |
| enabled | boolean | 取得を定期実行するか |
| crawl_interval_minutes | integer | 定期取得の取得間隔（分） |
| search_keyword | string または null | 検索ワード。無いときは null |
| platforms | string の配列 | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` |
| search_urls | string の配列 | 検索結果URL |
| required_keywords | string の配列 | 必須語 |
| negative_keywords | string の配列 | 除外語 |
| min_price | integer または null | 価格の下限。下限なしは null |
| max_price | integer または null | 価格の上限。上限なしは null |
| created_at | string | 作成日時。ISO 8601 |
| updated_at | string | 更新日時。ISO 8601 |
| crawl_enqueued_at | string または null | 定期取得で最後に一覧ジョブを積んだ日時。ISO 8601。まだ積んでいないときは null |

```json
{
  "id": 1,
  "name": "phone",
  "enabled": true,
  "crawl_interval_minutes": 60,
  "search_keyword": "phone",
  "platforms": [
    "mercari"
  ],
  "search_urls": [
    "https://jp.mercari.com/search?keyword=phone"
  ],
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000,
  "created_at": "2026-11-20T09:00:00.000+09:00",
  "updated_at": "2026-11-20T09:00:00.000+09:00",
  "crawl_enqueued_at": "2026-12-01T10:00:00.000+09:00"
}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `PUT /api/v1/product_monitoring/crawl_settings/:id`

id で指定した収集設定を検証して保存し、保存後の収集設定を返す。必須語・除外語・価格帯を変えたときは、新しい条件に合わない保存済みの収集結果を削除する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 収集設定の id |
| body | name | string | 必須 | 名前。1〜255文字 |
| body | enabled | boolean | 任意 | 省略時は false |
| body | crawl_interval_minutes | integer | 任意 | 10・20・30・40・50・60・120・180・240・360・480・720・1440 のいずれか。省略時は 10 |
| body | search_keyword | string または null | 任意 | 255文字以内。検索ワードとサイトは両方指定するか両方空 |
| body | platforms | string の配列 | 任意 | 省略時は空。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` |
| body | search_urls | string の配列 | 任意 | 省略時は空。5件まで、1件2048バイトまで。検索ワードとサイトが空なら1件以上必要 |
| body | required_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | negative_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | min_price | integer または null | 任意 | 0以上2147483647以下。省略または null は下限なし |
| body | max_price | integer または null | 任意 | 0以上2147483647以下。省略または null は上限なし。下限以下にはできない |

```json
{
  "name": "phone",
  "enabled": true,
  "crawl_interval_minutes": 60,
  "search_keyword": "phone",
  "platforms": [
    "mercari"
  ],
  "search_urls": [
    "https://jp.mercari.com/search?keyword=phone"
  ],
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000
}
```

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| id | integer | 収集設定の id |
| name | string | 名前。1〜255文字 |
| enabled | boolean | 取得を定期実行するか |
| crawl_interval_minutes | integer | 定期取得の取得間隔（分） |
| search_keyword | string または null | 検索ワード。無いときは null |
| platforms | string の配列 | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` |
| search_urls | string の配列 | 検索結果URL |
| required_keywords | string の配列 | 必須語 |
| negative_keywords | string の配列 | 除外語 |
| min_price | integer または null | 価格の下限。下限なしは null |
| max_price | integer または null | 価格の上限。上限なしは null |
| created_at | string | 作成日時。ISO 8601 |
| updated_at | string | 更新日時。ISO 8601 |
| crawl_enqueued_at | string または null | 定期取得で最後に一覧ジョブを積んだ日時。ISO 8601。まだ積んでいないときは null |

```json
{
  "id": 1,
  "name": "phone",
  "enabled": true,
  "crawl_interval_minutes": 60,
  "search_keyword": "phone",
  "platforms": [
    "mercari"
  ],
  "search_urls": [
    "https://jp.mercari.com/search?keyword=phone"
  ],
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000,
  "created_at": "2026-11-20T09:00:00.000+09:00",
  "updated_at": "2026-11-20T09:00:00.000+09:00",
  "crawl_enqueued_at": "2026-12-01T10:00:00.000+09:00"
}
```

**400**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | 名前が1〜255文字でない、価格が0以上2147483647以下の整数でない、最低価格が最高価格より高い、語句が文字列でないか255文字を超えるか51件以上、有効状態が true でも false でもない、ときの文言。またはサイトの値が取り得る値以外、検索結果URLが5件超・2048バイト超・重複・HTTPSの検索URLでない、ホストまたはパスが非対応、クエリが必要、検索ワードとサイトの片方だけ、検索手段が一つもない、Yahoo!フリマの検索ワードが空または `/` と制御文字を含む、イオシスの `t=g`、じゃんぱらの `KEYWORDS` が空、ときの文言 |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "最低価格は最高価格以下にしてください",
    "details": []
  }
}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `DELETE /api/v1/product_monitoring/crawl_settings/:id`

id で指定した収集設定を削除する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 収集設定の id |

```
/api/v1/product_monitoring/crawl_settings/1
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| （ボディ） | object | 空オブジェクト |

```json
{}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

**400**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | `Bad Request.`。削除できなかったとき |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "Bad Request.",
    "details": []
  }
}
```

## `POST /api/v1/product_monitoring/crawl_settings/:id/sync`

保存済みの条件で取得して保存するジョブを受け付ける。取得は応答のあとで、応答の時点で完了しているとは限らない。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 収集設定の id |

```
/api/v1/product_monitoring/crawl_settings/1/sync
```

リクエストボディなし。

**202**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| （ボディ） | object | 空オブジェクト |

```json
{}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

**400**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | 保存済みの検索結果URLが検索URLとして不正なときの文言 |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "URL must be an HTTPS search URL",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/crawl_results`

除外した出品と除外する出品者の出品を除いた収集結果を返す。`crawl_setting_id` が無いときは収集設定ごとに id の新しい順で最大8件と、販売状態ごとの件数を返す。あるときはその収集設定の行を id の新しい順にすべて返し、`counts` は含まれない。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| query | crawl_setting_id | integer | 任意 | 収集設定の id。指定するとその設定の全件 |

```
/api/v1/product_monitoring/crawl_results?crawl_setting_id=1
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| crawl_results | array | 収集結果。`crawl_setting_id` が無いときは収集設定ごとに最大8件 |
| crawl_results[].id | integer | 収集結果の id |
| crawl_results[].crawl_setting_id | integer | 収集設定の id |
| crawl_results[].platform | string | サイト |
| crawl_results[].external_id | string | サイト上の出品ID |
| crawl_results[].name | string | 出品名 |
| crawl_results[].product_url | string | 出品URL |
| crawl_results[].thumbnail_url | string または null | サムネイルURL。無いときは null |
| crawl_results[].price | integer | 価格 |
| crawl_results[].buyout_price | integer または null | 即決価格。無いときは null |
| crawl_results[].sold | boolean または null | 売り切れなら true、販売中なら false、不明なら null |
| crawl_results[].sold_at | string または null | 売れた日。無いときは null |
| crawl_results[].ends_at | string または null | 終了日時。無いときは null |
| crawl_results[].created_at | string | 作成日時。ISO 8601 |
| crawl_results[].updated_at | string | 更新日時。ISO 8601 |
| crawl_results[].recency_at | string または null | 新着順の時刻。売れた日が無い売り切れは null |
| crawl_results[].seller_id | string または null | サイト上の出品者ID。メルカリ・Yahoo!フリマ・ヤフオクの一覧で分かったときだけ。分からないときは null |
| counts | array | `crawl_setting_id` が無いときだけ。販売状態ごとの件数 |
| counts[].crawl_setting_id | integer | 収集設定の id |
| counts[].sold | boolean または null | その件数の販売状態 |
| counts[].count | integer | 件数 |

```json
{
  "crawl_results": [
    {
      "id": 10,
      "crawl_setting_id": 1,
      "platform": "iosys",
      "external_id": "item-1",
      "name": "phone",
      "product_url": "https://example.com/items/item-1",
      "thumbnail_url": null,
      "price": 1200,
      "buyout_price": null,
      "sold": false,
      "sold_at": null,
      "ends_at": null,
      "created_at": "2026-11-20T09:00:00.000+09:00",
      "updated_at": "2026-11-20T09:00:00.000+09:00",
      "recency_at": "2026-11-20T09:00:00.000+09:00",
      "seller_id": null
    }
  ],
  "counts": [
    {
      "crawl_setting_id": 1,
      "sold": false,
      "count": 3
    }
  ]
}
```

## `POST /api/v1/product_monitoring/crawl_results/search`

共有の保存済み収集結果から、抽出条件に一致する出品を1ページ返す。除外した出品と除外する出品者の出品は含めない。販売状態はモニタリング設定の詳細と同じ意味で、`sold` が true のものを売り切れ、true でないもの（不明を含む）を販売中とする。収集や保存は実行しない。

| body | 型 | 説明 |
| --- | --- | --- |
| required_keywords | string の配列 | 各255文字、50件まで。省略時は空 |
| negative_keywords | string の配列 | 各255文字、50件まで。省略時は空 |
| min_price | integer または null | 0以上2147483647以下。省略または null は下限なし |
| max_price | integer または null | 0以上2147483647以下。省略または null は上限なし。下限以上 |
| sale_status | string | `all`（すべて）、`on_sale`（販売中。`sold` が true でないもの。不明を含む）、`sold`（売り切れ。`sold` が true）。省略時は `all`。モニタリング設定の詳細と同じ |
| sort | string | `newest`、`price_asc`、`price_desc`。省略時は `newest` |
| page | integer | 1以上。省略時は1 |

```json
{ "required_keywords": ["iPad", "Pro"], "negative_keywords": ["ケース"], "min_price": 1000, "sale_status": "on_sale", "sort": "newest", "page": 1 }
```

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| crawl_results | array | 収集結果。要素は収集結果一覧と同じ。該当なしは空の配列 |
| page | integer | 指定ページ |
| per_page | integer | 1ページの上限（12件） |
| has_more | boolean | 次のページがあるか |

```json
{ "crawl_results": [], "page": 1, "per_page": 12, "has_more": false }
```

抽出条件・販売状態・並び順・ページが不正な場合は400を返す。

## `DELETE /api/v1/product_monitoring/crawl_results/:id`

指定した収集結果の行を削除する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 収集結果の id |

```
/api/v1/product_monitoring/crawl_results/10
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| （ボディ） | object | 空オブジェクト |

```json
{}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/monitors`

保存済みのモニタリング設定を id の新しい順に返し、通知先が設定されているかも返す。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| monitors | array | モニタリング設定 |
| monitors[].id | integer | モニタリング設定の id |
| monitors[].name | string | 名前。1〜255文字 |
| monitors[].enabled | boolean | 最安値の通知評価を行うか |
| monitors[].newest_notification_enabled | boolean | 新着の通知評価を行うか |
| monitors[].required_keywords | string の配列 | 必須語 |
| monitors[].negative_keywords | string の配列 | 除外語 |
| monitors[].min_price | integer または null | 価格の下限。下限なしは null |
| monitors[].max_price | integer または null | 価格の上限。上限なしは null |
| monitors[].created_at | string | 作成日時。ISO 8601 |
| monitors[].updated_at | string | 更新日時。ISO 8601 |
| discord_configured | boolean | 通知先が使える形で設定されているか |

```json
{
  "monitors": [
    {
      "id": 1,
      "name": "phone",
      "enabled": false,
      "newest_notification_enabled": false,
      "required_keywords": [
        "phone"
      ],
      "negative_keywords": [
        "case"
      ],
      "min_price": 1000,
      "max_price": 50000,
      "created_at": "2026-11-20T09:00:00.000+09:00",
      "updated_at": "2026-11-20T09:00:00.000+09:00"
    }
  ],
  "discord_configured": false
}
```

## `POST /api/v1/product_monitoring/monitors`

モニタリング設定を検証して保存し、保存した設定を返す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| body | name | string | 必須 | 名前。1〜255文字 |
| body | enabled | boolean | 任意 | 省略時は false |
| body | newest_notification_enabled | boolean | 任意 | 省略時は false |
| body | required_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | negative_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | min_price | integer または null | 任意 | 0以上2147483647以下。省略または null は下限なし |
| body | max_price | integer または null | 任意 | 0以上2147483647以下。省略または null は上限なし |

```json
{
  "name": "phone",
  "enabled": false,
  "newest_notification_enabled": false,
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000
}
```

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| id | integer | モニタリング設定の id |
| name | string | 名前。1〜255文字 |
| enabled | boolean | 最安値の通知評価を行うか |
| newest_notification_enabled | boolean | 新着の通知評価を行うか |
| required_keywords | string の配列 | 必須語 |
| negative_keywords | string の配列 | 除外語 |
| min_price | integer または null | 価格の下限。下限なしは null |
| max_price | integer または null | 価格の上限。上限なしは null |
| created_at | string | 作成日時。ISO 8601 |
| updated_at | string | 更新日時。ISO 8601 |

```json
{
  "id": 1,
  "name": "phone",
  "enabled": false,
  "newest_notification_enabled": false,
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000,
  "created_at": "2026-11-20T09:00:00.000+09:00",
  "updated_at": "2026-11-20T09:00:00.000+09:00"
}
```

**400**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | 名前が1〜255文字でない、価格が0以上2147483647以下の整数でない、最低価格が最高価格より高い、語句が文字列でないか255文字を超えるか51件以上、有効状態が true でも false でもない、ときの文言 |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "名前は1〜255文字で入力してください",
    "details": []
  }
}
```

## `PUT /api/v1/product_monitoring/monitors/:id`

id で指定したモニタリング設定を検証して保存し、保存後の設定を返す。抽出条件を変えたときは、それまでの日次相場を削除する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | モニタリング設定の id |
| body | name | string | 必須 | 名前。1〜255文字 |
| body | enabled | boolean | 任意 | 省略時は false |
| body | newest_notification_enabled | boolean | 任意 | 省略時は false |
| body | required_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | negative_keywords | string の配列 | 任意 | 省略時は空。各255文字、50件まで |
| body | min_price | integer または null | 任意 | 0以上2147483647以下。省略または null は下限なし |
| body | max_price | integer または null | 任意 | 0以上2147483647以下。省略または null は上限なし |

```json
{
  "name": "phone",
  "enabled": false,
  "newest_notification_enabled": false,
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000
}
```

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| id | integer | モニタリング設定の id |
| name | string | 名前。1〜255文字 |
| enabled | boolean | 最安値の通知評価を行うか |
| newest_notification_enabled | boolean | 新着の通知評価を行うか |
| required_keywords | string の配列 | 必須語 |
| negative_keywords | string の配列 | 除外語 |
| min_price | integer または null | 価格の下限。下限なしは null |
| max_price | integer または null | 価格の上限。上限なしは null |
| created_at | string | 作成日時。ISO 8601 |
| updated_at | string | 更新日時。ISO 8601 |

```json
{
  "id": 1,
  "name": "phone",
  "enabled": false,
  "newest_notification_enabled": false,
  "required_keywords": [
    "phone"
  ],
  "negative_keywords": [
    "case"
  ],
  "min_price": 1000,
  "max_price": 50000,
  "created_at": "2026-11-20T09:00:00.000+09:00",
  "updated_at": "2026-11-20T09:00:00.000+09:00"
}
```

**400**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | 名前が1〜255文字でない、価格が0以上2147483647以下の整数でない、最低価格が最高価格より高い、語句が文字列でないか255文字を超えるか51件以上、有効状態が true でも false でもない、ときの文言 |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "価格は0以上の整数で入力してください",
    "details": []
  }
}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `DELETE /api/v1/product_monitoring/monitors/:id`

id で指定したモニタリング設定と、その日次相場を削除する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | モニタリング設定の id |

```
/api/v1/product_monitoring/monitors/1
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| （ボディ） | object | 空オブジェクト |

```json
{}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/monitors/:id/crawl_results`

抽出条件に合う、除外されていない収集結果を返す。同じ出品は1件。`sale_status`、`sort`、`page` のいずれもないときは、新着順の最大8件で、売れた日が無い売り切れは含まない。いずれかがあるときは詳細の1ページで、売れた日が無い売り切れは新着順の末尾に含む。1ページは最大12件。画面でページを切り替えると、指定したページの収集結果に表示を入れ替える。販売状態または並びを変えたときは1ページ目を取得する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | モニタリング設定の id |
| query | sale_status | string | 任意 | 詳細の販売状態。`all`（すべて）、`on_sale`（販売中。`sold` が true でないもの）、`sold`（売り切れ）。省略時は `all`。この項目、`sort`、`page` のいずれかがあると詳細の1ページを返す |
| query | sort | string | 任意 | 詳細の並び。`newest`（新着順。`recency_at` の降順、空は末尾、同じ位置は id の降順）、`price_asc`（価格の安い順）、`price_desc`（価格の高い順）。価格が同じときは id の降順。省略時は `newest` |
| query | page | integer | 任意 | 詳細のページ。1から。省略時は 1 |

```
/api/v1/product_monitoring/monitors/1/crawl_results?sale_status=all&sort=newest&page=1
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| crawl_results | array | 収集結果。詳細のときは指定した並びの1ページ、一覧のときは新着の新しい順で最大8件 |
| crawl_results[].id | integer | 収集結果の id |
| crawl_results[].crawl_setting_id | integer | 収集設定の id |
| crawl_results[].platform | string | サイト |
| crawl_results[].external_id | string | サイト上の出品ID |
| crawl_results[].name | string | 出品名 |
| crawl_results[].product_url | string | 出品URL |
| crawl_results[].thumbnail_url | string または null | サムネイルURL。無いときは null |
| crawl_results[].price | integer | 価格 |
| crawl_results[].buyout_price | integer または null | 即決価格。無いときは null |
| crawl_results[].sold | boolean または null | 売り切れなら true、販売中なら false、不明なら null |
| crawl_results[].sold_at | string または null | 売れた日。無いときは null |
| crawl_results[].ends_at | string または null | 終了日時。無いときは null |
| crawl_results[].created_at | string | 作成日時。ISO 8601 |
| crawl_results[].updated_at | string | 更新日時。ISO 8601 |
| crawl_results[].recency_at | string または null | 新着順の時刻。売れた日が無い売り切れは null |
| crawl_results[].seller_id | string または null | サイト上の出品者ID。メルカリ・Yahoo!フリマ・ヤフオクの一覧で分かったときだけ。分からないときは null |
| page | integer | 詳細のページ。1から。一覧のときは無い |
| per_page | integer | 詳細の1ページの件数。12。一覧のときは無い |
| has_more | boolean | 詳細で、同じ条件の次のページがあるとき true。最終ページでは false。一覧のときは無い |

```json
{
  "crawl_results": [
    {
      "id": 10,
      "crawl_setting_id": 1,
      "platform": "iosys",
      "external_id": "item-1",
      "name": "phone",
      "product_url": "https://example.com/items/item-1",
      "thumbnail_url": null,
      "price": 1200,
      "buyout_price": null,
      "sold": false,
      "sold_at": null,
      "ends_at": null,
      "created_at": "2026-11-20T09:00:00.000+09:00",
      "updated_at": "2026-11-20T09:00:00.000+09:00",
      "recency_at": "2026-11-20T09:00:00.000+09:00",
      "seller_id": null
    }
  ],
  "page": 1,
  "per_page": 12,
  "has_more": false
}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

**400**

`sale_status`、`sort`、`page` のいずれかが不正なとき。

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | `販売状態が不正です`、`並びが不正です`、`page は1以上の整数で指定してください` のいずれか |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "page は1以上の整数で指定してください",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/monitors/:id/summary`

販売中の最安値と、平均取引価格のある最新の日の平均取引価格を返す。一覧の8件の外も含む。該当がなければ null。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | モニタリング設定の id |

```
/api/v1/product_monitoring/monitors/1/summary
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| lowest_price | integer または null | 販売中の最安値 |
| latest_average_transaction_price | integer または null | 平均取引価格のある最新の日の値 |

```json
{
  "lowest_price": 300,
  "latest_average_transaction_price": 800
}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `POST /api/v1/product_monitoring/monitors/:id/aggregate_daily_market_prices`

今日を含む直近30日の日次相場を集計して保存する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | モニタリング設定の id |

```
/api/v1/product_monitoring/monitors/1/aggregate_daily_market_prices
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| （ボディ） | object | 空オブジェクト |

```json
{}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/monitors/:id/transactions`

抽出条件に合い、売れた日が期間内の収集結果を、売れた日の新しい順に返す。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | モニタリング設定の id |
| query | start_date | string | 必須 | 開始日。`YYYY-MM-DD` |
| query | end_date | string | 必須 | 終了日。開始日以降で、開始日からの日数が90未満 |

```
/api/v1/product_monitoring/monitors/1/transactions?start_date=2026-11-01&end_date=2026-11-20
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| transactions | array | 収集結果 |
| transactions[].id | integer | 収集結果の id |
| transactions[].crawl_setting_id | integer | 収集設定の id |
| transactions[].platform | string | サイト |
| transactions[].external_id | string | サイト上の出品ID |
| transactions[].name | string | 出品名 |
| transactions[].product_url | string | 出品URL |
| transactions[].thumbnail_url | string または null | サムネイルURL。無いときは null |
| transactions[].price | integer | 価格 |
| transactions[].buyout_price | integer または null | 即決価格。無いときは null |
| transactions[].sold | boolean または null | 売り切れなら true、販売中なら false、不明なら null |
| transactions[].sold_at | string または null | 売れた日。無いときは null |
| transactions[].ends_at | string または null | 終了日時。無いときは null |
| transactions[].created_at | string | 作成日時。ISO 8601 |
| transactions[].updated_at | string | 更新日時。ISO 8601 |
| transactions[].recency_at | string または null | 新着順の時刻。売れた日が無い売り切れは null |
| transactions[].seller_id | string または null | サイト上の出品者ID。メルカリ・Yahoo!フリマ・ヤフオクの一覧で分かったときだけ。分からないときは null |

```json
{
  "transactions": [
    {
      "id": 10,
      "crawl_setting_id": 1,
      "platform": "iosys",
      "external_id": "item-1",
      "name": "phone",
      "product_url": "https://example.com/items/item-1",
      "thumbnail_url": null,
      "price": 1200,
      "buyout_price": null,
      "sold": true,
      "sold_at": "2026-11-20T09:00:00.000+09:00",
      "ends_at": null,
      "created_at": "2026-11-20T09:00:00.000+09:00",
      "updated_at": "2026-11-20T09:00:00.000+09:00",
      "recency_at": "2026-11-20T09:00:00.000+09:00",
      "seller_id": null
    }
  ]
}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

**400**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | `期間は開始日から90日以内で指定してください`。終了日が開始日より前、または日数が90以上のとき。日付として読めないときは解析に失敗した文言 |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "期間は開始日から90日以内で指定してください",
    "details": []
  }
}
```

**503**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 503 |
| error.message | string | `Internal Server Error.`。`start_date` または `end_date` が無いとき |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 503,
    "message": "Internal Server Error.",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/daily_market_prices`

すべてのモニタリング設定の日次相場を、モニタリング設定の id と日付の順に返す。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| daily_market_prices | array | 日次相場 |
| daily_market_prices[].id | integer | 日次相場の id |
| daily_market_prices[].date | string | 日付。`YYYY-MM-DD` |
| daily_market_prices[].average_transaction_price | integer または null | 平均取引価格。取引がなければ null |
| daily_market_prices[].transaction_count | integer | 取引件数 |
| daily_market_prices[].created_at | string | 作成日時。ISO 8601 |
| daily_market_prices[].updated_at | string | 更新日時。ISO 8601 |
| daily_market_prices[].monitor_id | integer | モニタリング設定の id |

```json
{
  "daily_market_prices": [
    {
      "id": 1,
      "date": "2026-11-20",
      "average_transaction_price": 800,
      "transaction_count": 1,
      "created_at": "2026-11-20T09:00:00.000+09:00",
      "updated_at": "2026-11-20T09:00:00.000+09:00",
      "monitor_id": 1
    }
  ]
}
```

## `GET /api/v1/product_monitoring/excluded_sellers`

計測から除外する出品者を id の新しい順に返す。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| excluded_sellers | array | 除外する出品者 |
| excluded_sellers[].id | integer | 除外する出品者の id |
| excluded_sellers[].platform | string | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction` |
| excluded_sellers[].seller_id | string | サイト上の出品者ID |
| excluded_sellers[].created_at | string | 登録日時。ISO 8601 |
| excluded_sellers[].updated_at | string | 更新日時。ISO 8601 |

```json
{
  "excluded_sellers": [
    {
      "id": 1,
      "platform": "yahoo_auction",
      "seller_id": "seller-1",
      "created_at": "2026-11-28T09:00:00.000+09:00",
      "updated_at": "2026-11-28T09:00:00.000+09:00"
    }
  ]
}
```

## `POST /api/v1/product_monitoring/excluded_sellers`

サイトと出品者IDの組を、計測から除外する出品者として登録する。出品者IDは前後の空白を除き、大文字小文字を区別してそのまま保存する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| body | platform | string | 必須 | `mercari`、`yahoo_fleamarket`、`yahoo_auction` のいずれか |
| body | seller_id | string | 必須 | サイト上の出品者ID。英数字と `_`・`.`・`-` で255文字以内 |

```json
{
  "platform": "yahoo_auction",
  "seller_id": "seller-1"
}
```

**200**

登録した除外する出品者。項目は `GET /api/v1/product_monitoring/excluded_sellers` の `excluded_sellers[]` と同じ。

```json
{
  "id": 1,
  "platform": "yahoo_auction",
  "seller_id": "seller-1",
  "created_at": "2026-11-28T09:00:00.000+09:00",
  "updated_at": "2026-11-28T09:00:00.000+09:00"
}
```

**400**

サイトが対象外、または出品者IDの形式が違うとき。

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | `サイトの指定が不正です`、または `出品者IDは英数字と「_」「.」「-」の255文字以内で入力してください` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "サイトの指定が不正です",
    "details": []
  }
}
```

**409**

同じサイトの同じ出品者IDが登録済みのとき。

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 409 |
| error.message | string | `Conflict.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 409,
    "message": "Conflict.",
    "details": []
  }
}
```

## `DELETE /api/v1/product_monitoring/excluded_sellers/:id`

除外する出品者の登録を解除する。収集結果は消さない。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 除外する出品者の id |

```
/api/v1/product_monitoring/excluded_sellers/1
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| （ボディ） | object | 空オブジェクト |

```json
{}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```

## `GET /api/v1/product_monitoring/excluded_listings`

除外した出品を id の新しい順に返す。名前・商品ページ・画像は、同じ出品（`platform` と `external_id` の組）の収集結果のうち id が最も大きい行から引く。

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| excluded_listings | array | 除外した出品 |
| excluded_listings[].id | integer | 除外した出品の id |
| excluded_listings[].platform | string | サイト |
| excluded_listings[].external_id | string | サイト上の出品ID |
| excluded_listings[].name | string または null | 出品名。同じ出品の収集結果が残っていなければ null |
| excluded_listings[].product_url | string または null | 出品URL。同じ出品の収集結果が残っていなければ null |
| excluded_listings[].thumbnail_url | string または null | サムネイルURL。無いとき、または同じ出品の収集結果が残っていなければ null |
| excluded_listings[].created_at | string | 除外した日時。ISO 8601 |
| excluded_listings[].updated_at | string | 更新日時。ISO 8601 |

```json
{
  "excluded_listings": [
    {
      "id": 1,
      "platform": "mercari",
      "external_id": "m123",
      "name": "phone",
      "product_url": "https://jp.mercari.com/item/m123",
      "thumbnail_url": null,
      "created_at": "2026-12-01T09:00:00.000+09:00",
      "updated_at": "2026-12-01T09:00:00.000+09:00"
    }
  ]
}
```

## `POST /api/v1/product_monitoring/excluded_listings`

サイトと出品IDの組を、除外した出品として登録する。どの収集設定の収集結果かによらず、同じ組の収集結果をすべて外す。出品IDは前後の空白を除いて保存する。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| body | platform | string | 必須 | `mercari`、`iosys`、`janpara`、`yahoo_fleamarket`、`yahoo_auction`、`treasure_factory` のいずれか |
| body | external_id | string | 必須 | サイト上の出品ID。1〜255文字 |

```json
{
  "platform": "mercari",
  "external_id": "m123"
}
```

**200**

登録した除外した出品。項目は `GET /api/v1/product_monitoring/excluded_listings` の `excluded_listings[]` から `name`・`product_url`・`thumbnail_url` を除いたもの。

```json
{
  "id": 1,
  "platform": "mercari",
  "external_id": "m123",
  "created_at": "2026-12-01T09:00:00.000+09:00",
  "updated_at": "2026-12-01T09:00:00.000+09:00"
}
```

**400**

サイトが対象外、または出品IDが空か255文字を超えるとき。

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 400 |
| error.message | string | `サイトの指定が不正です`、または `出品IDの指定が不正です` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 400,
    "message": "サイトの指定が不正です",
    "details": []
  }
}
```

**409**

同じサイトの同じ出品IDが登録済みのとき。

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 409 |
| error.message | string | `Conflict.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 409,
    "message": "Conflict.",
    "details": []
  }
}
```

## `DELETE /api/v1/product_monitoring/excluded_listings/:id`

除外を取り消す。収集結果は消さない。

| 場所 | 名前 | 型 | 必須 | 説明 |
| --- | --- | --- | --- | --- |
| path | id | integer | 必須 | 除外した出品の id |

```
/api/v1/product_monitoring/excluded_listings/1
```

リクエストボディなし。

**200**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| （ボディ） | object | 空オブジェクト |

```json
{}
```

**404**

| 名前 | 型 | 説明 |
| --- | --- | --- |
| error.code | integer | 404 |
| error.message | string | `Not Found.` |
| error.details | array | 空配列 |

```json
{
  "error": {
    "code": 404,
    "message": "Not Found.",
    "details": []
  }
}
```
