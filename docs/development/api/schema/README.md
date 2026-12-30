# Price Monitoring API
BFF（Rails）が frontend に提供する API。日時は ISO 8601 の文字列。

## Version: 0.0.0

---
## BackmarketMonitoring

### [GET] /api/v1/backmarket_monitoring/watch_results
収集設定ごとに、在庫のある出品の最新の収集結果を返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [BackmarketMonitoring.WatchResultList](#backmarketmonitoringwatchresultlist-schema)<br> |

### [GET] /api/v1/backmarket_monitoring/watch_targets
収集設定を id の新しい順に返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [BackmarketMonitoring.WatchTargetList](#backmarketmonitoringwatchtargetlist-schema)<br> |

### [POST] /api/v1/backmarket_monitoring/watch_targets
収集設定を保存し、保存した収集設定を返す

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [BackmarketMonitoring.CreateWatchTargetRequest](#backmarketmonitoringcreatewatchtargetrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [BackmarketMonitoring.WatchTarget](#backmarketmonitoringwatchtarget-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [PUT] /api/v1/backmarket_monitoring/watch_targets/{id}
収集設定を更新し、更新した収集設定を返す

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 収集設定の id | Yes | long |

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [BackmarketMonitoring.UpdateWatchTargetRequest](#backmarketmonitoringupdatewatchtargetrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [BackmarketMonitoring.WatchTarget](#backmarketmonitoringwatchtarget-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [DELETE] /api/v1/backmarket_monitoring/watch_targets/{id}
収集設定と、その収集結果を削除する

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 収集設定の id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

---
## Auth

### [GET] /api/v1/current_user
セッションの Cookie から、ログイン中のユーザーを返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Auth.CurrentUserResponse](#authcurrentuserresponse-schema)<br> |

### [GET] /auth/csrf_token
セッションの CSRF トークンを返す。アクセストークンの更新に失敗したときは、セッションを破棄してログインの開始へ 302 でリダイレクトする

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Auth.CsrfTokenResponse](#authcsrftokenresponse-schema)<br> |

### [DELETE] /logout
BFF のセッションを終了し、ブラウザを移す先を返す。`Accept: application/json` を付けないと、移す先へ 303 でリダイレクトする。アクセストークンの更新に失敗したときは、セッションを破棄してログインの開始へ 302 でリダイレクトする

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| X-CSRF-Token | header | `/auth/csrf_token` で取った CSRF トークン | Yes | string |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Auth.LogoutResponse](#authlogoutresponse-schema)<br> |
| 422 | CSRF トークンが無いか、セッションに合わない。本文は Rails の既定のエラー応答で、形を決めていない |  |

---
## ProductMonitoring

### [GET] /api/v1/product_monitoring/crawl_results
除外した出品と除外する出品者の出品を除いた収集結果を返す

#### Parameters

| Name | Located in | Description | Required | Schema | Explode |
| ---- | ---------- | ----------- | -------- | ------ | ------- |
| crawl_setting_id | query | 収集設定の id。指定するとその収集設定の収集結果をすべて返す | No | long | No |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.CrawlResultList](#productmonitoringcrawlresultlist-schema)<br> |

### [POST] /api/v1/product_monitoring/crawl_results/search
保存済みの収集結果から、抽出条件に合う出品を1ページ返す。除外した出品と除外する出品者の出品は含めない。収集や保存は実行しない

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [ProductMonitoring.CrawlResultSearchRequest](#productmonitoringcrawlresultsearchrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.CrawlResultPage](#productmonitoringcrawlresultpage-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [DELETE] /api/v1/product_monitoring/crawl_results/{id}
収集結果の行を削除する

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 収集結果の id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/crawl_settings
収集設定を id の新しい順に返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.CrawlSettingList](#productmonitoringcrawlsettinglist-schema)<br> |

### [POST] /api/v1/product_monitoring/crawl_settings
収集設定を検証して保存し、保存した収集設定を返す

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [ProductMonitoring.CrawlSettingRequest](#productmonitoringcrawlsettingrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.CrawlSetting](#productmonitoringcrawlsetting-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/crawl_settings/{id}
収集設定を返す

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 収集設定の id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.CrawlSetting](#productmonitoringcrawlsetting-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [PUT] /api/v1/product_monitoring/crawl_settings/{id}
収集設定を検証して保存し、保存後の収集設定を返す。必須語・除外語・価格帯を変えたときは、新しい条件に合わない保存済みの収集結果を削除する

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 収集設定の id | Yes | long |

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [ProductMonitoring.CrawlSettingRequest](#productmonitoringcrawlsettingrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.CrawlSetting](#productmonitoringcrawlsetting-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [DELETE] /api/v1/product_monitoring/crawl_settings/{id}
収集設定を削除する。削除できなかったときは 400 を返す

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 収集設定の id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [POST] /api/v1/product_monitoring/crawl_settings/{id}/sync
保存済みの条件で取得して保存するジョブを受け付ける。取得は応答のあとで、応答の時点で完了しているとは限らない。保存済みの検索結果URLが検索URLとして不正なときは 400 を返す

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 収集設定の id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 202 | The request has been accepted for processing, but processing has not yet completed. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/daily_market_prices
すべてのモニターの日次相場を、モニターの id と日付の順に返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.DailyMarketPriceList](#productmonitoringdailymarketpricelist-schema)<br> |

### [GET] /api/v1/product_monitoring/excluded_listings
除外した出品を id の新しい順に返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.ExcludedListingList](#productmonitoringexcludedlistinglist-schema)<br> |

### [POST] /api/v1/product_monitoring/excluded_listings
サイトと出品IDの組を、除外した出品として登録する。どの収集設定の収集結果かによらず、同じ組の収集結果をすべて外す。同じ組が登録済みなら 409 を返す

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [ProductMonitoring.ExcludedListingRequest](#productmonitoringexcludedlistingrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.ExcludedListing](#productmonitoringexcludedlisting-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 409 | 同じ内容が登録済み | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [DELETE] /api/v1/product_monitoring/excluded_listings/{id}
除外を取り消す。収集結果は消さない

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 除外した出品の id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/excluded_sellers
除外する出品者を id の新しい順に返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.ExcludedSellerList](#productmonitoringexcludedsellerlist-schema)<br> |

### [POST] /api/v1/product_monitoring/excluded_sellers
サイトと出品者IDの組を、除外する出品者として登録する。同じ組が登録済みなら 409 を返す

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [ProductMonitoring.ExcludedSellerRequest](#productmonitoringexcludedsellerrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.ExcludedSeller](#productmonitoringexcludedseller-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 409 | 同じ内容が登録済み | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [DELETE] /api/v1/product_monitoring/excluded_sellers/{id}
除外する出品者の登録を解除する。収集結果は消さない

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | 除外する出品者の id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/monitors
モニターを id の新しい順に返し、通知先が設定されているかも返す

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.MonitorList](#productmonitoringmonitorlist-schema)<br> |

### [POST] /api/v1/product_monitoring/monitors
モニターを検証して保存し、保存した設定を返す

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [ProductMonitoring.MonitorRequest](#productmonitoringmonitorrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.Monitor](#productmonitoringmonitor-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [PUT] /api/v1/product_monitoring/monitors/{id}
モニターを検証して保存し、保存後の設定を返す。抽出条件を変えたときは、それまでの日次相場を削除する

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | モニターの id | Yes | long |

#### Request Body

| Required | Schema |
| -------- | ------ |
|  Yes | **application/json**: [ProductMonitoring.MonitorRequest](#productmonitoringmonitorrequest-schema)<br> |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.Monitor](#productmonitoringmonitor-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [DELETE] /api/v1/product_monitoring/monitors/{id}
モニターと、その日次相場を削除する

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | モニターの id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [POST] /api/v1/product_monitoring/monitors/{id}/aggregate_daily_market_prices
今日を含む直近365日の日次相場を集計して保存する

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | モニターの id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [Common.EmptyResponse](#commonemptyresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/monitors/{id}/crawl_results
抽出条件に合う、除外されていない収集結果を返す

#### Parameters

| Name | Located in | Description | Required | Schema | Explode |
| ---- | ---------- | ----------- | -------- | ------ | ------- |
| id | path | モニターの id | Yes | long |  |
| sale_status | query | 詳細の販売状態。省略時は `all` | No | [ProductMonitoring.SaleStatus](#productmonitoringsalestatus-schema) | No |
| sort | query | 詳細の並び。省略時は `newest` | No | [ProductMonitoring.CrawlResultSort](#productmonitoringcrawlresultsort-schema) | No |
| page | query | 詳細のページ。1から。省略時は 1 | No | integer | No |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.MonitorCrawlResultList](#productmonitoringmonitorcrawlresultlist-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/monitors/{id}/summary
販売中の最安値と、直近30日の平均取引価格を返す

#### Parameters

| Name | Located in | Description | Required | Schema |
| ---- | ---------- | ----------- | -------- | ------ |
| id | path | モニターの id | Yes | long |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.MonitorSummary](#productmonitoringmonitorsummary-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

### [GET] /api/v1/product_monitoring/monitors/{id}/transactions
抽出条件に合い、売れた日が期間内の収集結果を、売れた日の新しい順に返す。終了日が開始日より前、または開始日からの日数が365以上なら 400 を返す

#### Parameters

| Name | Located in | Description | Required | Schema | Explode |
| ---- | ---------- | ----------- | -------- | ------ | ------- |
| id | path | モニターの id | Yes | long |  |
| start_date | query | 開始日 | Yes | date | No |
| end_date | query | 終了日 | Yes | date | No |

#### Responses

| Code | Description | Schema |
| ---- | ----------- | ------ |
| 200 | The request has succeeded. | **application/json**: [ProductMonitoring.TransactionList](#productmonitoringtransactionlist-schema)<br> |
| 400 | 入力が不正 | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |
| 404 | 対象が無い | **application/json**: [Common.ErrorResponse](#commonerrorresponse-schema)<br> |

---
### Schemas

#### Auth.CsrfTokenResponse Schema

CSRF トークンのレスポンス

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| csrf_token | string | CSRF トークン。発行したセッションでだけ使える | Yes |

#### Auth.CurrentUser Schema

ログイン中のユーザー

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| name | string | 名前 | Yes |
| email | string | メールアドレス | Yes |

#### Auth.CurrentUserResponse Schema

ログイン状態

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| current_user | [Auth.CurrentUser](#authcurrentuser-schema) or null | ログイン中のユーザー。ログインしていないときは null | Yes |

#### Auth.LogoutResponse Schema

ログアウトのレスポンス

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| logout_url | string | ログアウトの後にブラウザを移す先。Provider のセッションも終了する URL で、ID トークンの無いセッションでは `/` | Yes |

#### BackmarketMonitoring.CreateWatchTargetRequest Schema

収集設定の登録内容

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| name | string | 名前。空白だけは不可 | Yes |
| seller_url | string | 出品者ページの URL（`https://www.backmarket.co.jp/ja-jp/s/<出品者>/<UUID>`）。`?` と `#` 以降は保存しない。保存する部分は255文字以内 | Yes |
| models | [ string ] | モデル。各100文字以内、`"` と `\\` は不可。小文字にし、重複を除いて保存する | Yes |
| enabled | boolean, <br>**Default:** true | 取得を定期実行するか | No |
| crawl_interval_minutes | integer, <br>**Default:** 60 | 取得間隔（分）。10・20・30・40・50・60・120・180・240・360・480・720・1440 のいずれか | No |

#### BackmarketMonitoring.UpdateWatchTargetRequest Schema

収集設定の更新内容。省略した項目は変えない。出品者ページの URL を変えると `merchant_id` は null に戻り、次の同期で読み直す

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| name | string | 名前。空白だけは不可 | No |
| seller_url | string | 出品者ページの URL。登録と同じ制約 | No |
| models | [ string ] | モデル。登録と同じ制約 | No |
| enabled | boolean | 取得を定期実行するか | No |
| crawl_interval_minutes | integer | 取得間隔（分）。登録と同じ選択肢 | No |

#### BackmarketMonitoring.WatchResult Schema

出品ごとの最新の収集結果

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| listing_id | long | 出品の ID | Yes |
| name | string | 商品名 | Yes |
| description | string or null | 構成（CPU・容量・メモリなど） | Yes |
| grade | string or null | グレード。`Aグレード` など | Yes |
| price | integer | 価格（円） | Yes |
| stock | integer | 在庫 | Yes |
| product_url | string | 出品の商品ページの URL | Yes |
| crawled_at | dateTime | 取得日時 | Yes |

#### BackmarketMonitoring.WatchResultList Schema

収集結果の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| watch_result_sections | [ [BackmarketMonitoring.WatchResultSection](#backmarketmonitoringwatchresultsection-schema) ] | 収集設定ごとの収集結果。収集設定の id の新しい順で、在庫のある出品が無い収集設定は含めない | Yes |

#### BackmarketMonitoring.WatchResultSection Schema

収集設定ごとの収集結果

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| watch_target_id | long | 収集設定の id | Yes |
| watch_target_name | string | 収集設定の名前 | Yes |
| seller_url | string | 出品者ページの URL | Yes |
| watch_results | [ [BackmarketMonitoring.WatchResult](#backmarketmonitoringwatchresult-schema) ] | 在庫のある出品の最新の収集結果。価格の安い順 | Yes |

#### BackmarketMonitoring.WatchTarget Schema

収集設定

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | 収集設定の id | Yes |
| name | string | 名前 | Yes |
| seller_url | string | 出品者ページの URL | Yes |
| merchant_id | integer or null | 出品者の数値 ID。初回の同期で読むまでは null | Yes |
| models | [ string ] | モデル。小文字 | Yes |
| enabled | boolean | 取得を定期実行するか | Yes |
| crawl_interval_minutes | integer | 定期取得の取得間隔（分） | Yes |
| crawl_enqueued_at | dateTime or null | 定期取得で最後に同期ジョブを積んだ日時。まだ積んでいないときは null | Yes |
| created_at | dateTime | 作成日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |

#### BackmarketMonitoring.WatchTargetList Schema

収集設定の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| watch_targets | [ [BackmarketMonitoring.WatchTarget](#backmarketmonitoringwatchtarget-schema) ] | 収集設定。id の新しい順 | Yes |

#### Common.EmptyResponse Schema

中身の無いレスポンス

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| Common.EmptyResponse | object | 中身の無いレスポンス |  |

#### Common.Error Schema

エラーの内容

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| code | integer | HTTP ステータスコード | Yes |
| message | string | エラーの説明 | Yes |
| details | [  ] | エラーの詳細。いまは常に空の配列 | Yes |

#### Common.ErrorResponse Schema

エラーのレスポンス

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| error | [Common.Error](#commonerror-schema) |  | Yes |

#### ProductMonitoring.CrawlResult Schema

収集結果

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | 収集結果の id | Yes |
| crawl_setting_id | long | 収集設定の id | Yes |
| platform | string | サイト | Yes |
| external_id | string | サイト上の出品ID | Yes |
| name | string | 出品名 | Yes |
| product_url | string | 出品URL | Yes |
| thumbnail_url | string or null | サムネイルURL。無いときは null | Yes |
| price | integer | 価格 | Yes |
| buyout_price | integer or null | 即決価格。無いときは null | Yes |
| sold | boolean or null | 売り切れなら true、販売中なら false、不明なら null | Yes |
| sold_at | dateTime or null | 売れた日。無いときは null | Yes |
| ends_at | dateTime or null | 終了日時。無いときは null | Yes |
| created_at | dateTime | 作成日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |
| recency_at | dateTime or null | 新着順の時刻。売れた日が無い売り切れは null | Yes |
| seller_id | string or null | サイト上の出品者ID。メルカリ・Yahoo!フリマ・ヤフオクの一覧で分かったときだけ。分からないときは null | Yes |

#### ProductMonitoring.CrawlResultList Schema

収集結果の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| crawl_results | [ [ProductMonitoring.CrawlResult](#productmonitoringcrawlresult-schema) ] | 収集結果。`crawl_setting_id` が無いときは収集設定ごとに新着順で最大8件、あるときはその収集設定の行を新着順にすべて。新着順は `recency_at` の降順、空は末尾、同じ位置は id の降順 | Yes |

#### ProductMonitoring.CrawlResultPage Schema

収集結果の1ページ

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| crawl_results | [ [ProductMonitoring.CrawlResult](#productmonitoringcrawlresult-schema) ] | 収集結果。同じ出品は1件。該当なしは空の配列 | Yes |
| page | integer | 指定したページ | Yes |
| per_page | integer | 1ページの上限。24 | Yes |
| has_more | boolean | 同じ条件の次のページがあるか | Yes |

#### ProductMonitoring.CrawlResultSearchRequest Schema

収集結果の検索条件

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| required_keywords | [ string ], <br>**Default:** [] | 必須語。各255文字以内 | No |
| negative_keywords | [ string ], <br>**Default:** [] | 除外語。各255文字以内 | No |
| min_price | integer or null | 価格の下限。null は下限なし | No |
| max_price | integer or null | 価格の上限。null は上限なし。下限より小さくできない | No |
| sale_status | [ProductMonitoring.SaleStatus](#productmonitoringsalestatus-schema) |  | No |
| sort | [ProductMonitoring.CrawlResultSort](#productmonitoringcrawlresultsort-schema) |  | No |
| page | integer, <br>**Default:** 1 | ページ。1から | No |

#### ProductMonitoring.CrawlResultSort Schema

並び。`newest`（新着順。`recency_at` の降順、空は末尾、同じ位置は id の降順）、`price_asc`（価格の安い順）、`price_desc`（価格の高い順）。価格が同じときは id の降順

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| ProductMonitoring.CrawlResultSort | string, <br>**Available values:** "newest", "price_asc", "price_desc" | 並び。`newest`（新着順。`recency_at` の降順、空は末尾、同じ位置は id の降順）、`price_asc`（価格の安い順）、`price_desc`（価格の高い順）。価格が同じときは id の降順 |  |

#### ProductMonitoring.CrawlSetting Schema

収集設定

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | 収集設定の id | Yes |
| name | string | 名前。1〜255文字 | Yes |
| enabled | boolean | 取得を定期実行するか | Yes |
| crawl_interval_minutes | integer | 定期取得の取得間隔（分） | Yes |
| search_keyword | string or null | 検索ワード。無いときは null | Yes |
| platforms | [ string ] | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` | Yes |
| search_urls | [ string ] | 検索結果URL | Yes |
| required_keywords | [ string ] | 必須語 | Yes |
| negative_keywords | [ string ] | 除外語 | Yes |
| min_price | integer or null | 価格の下限。下限なしは null | Yes |
| max_price | integer or null | 価格の上限。上限なしは null | Yes |
| created_at | dateTime | 作成日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |
| crawl_enqueued_at | dateTime or null | 定期取得で最後に一覧ジョブを積んだ日時。まだ積んでいないときは null | Yes |
| crawl_statuses | [ [ProductMonitoring.CrawlStatus](#productmonitoringcrawlstatus-schema) ] | サイトごとの取得の状況。サイトの並びは `platform` の昇順。一覧ジョブをまだ積んでいないサイトは含まない | Yes |

#### ProductMonitoring.CrawlSettingList Schema

収集設定の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| crawl_settings | [ [ProductMonitoring.CrawlSetting](#productmonitoringcrawlsetting-schema) ] | 収集設定。id の新しい順 | Yes |

#### ProductMonitoring.CrawlSettingRequest Schema

収集設定の登録・更新の内容。更新でも、省略した項目は既定値で保存する

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| name | string | 名前。空白だけは不可 | Yes |
| enabled | boolean, <br>**Default:** false | 取得を定期実行するか | No |
| crawl_interval_minutes | integer, <br>**Default:** 60 | 取得間隔（分）。10・20・30・40・50・60・120・180・240・360・480・720・1440 のいずれか | No |
| search_keyword | string or null | 検索ワード。255文字以内。前後の空白を除き、空なら null で保存する。検索ワードとサイトは両方指定するか両方空にする | No |
| platforms | [ string ], <br>**Default:** [] | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory`。Yahoo!フリマを含むときは、検索ワードに `/` と制御文字を使えない | No |
| search_urls | [ string ], <br>**Default:** [] | 検索結果URL。1件2048バイトまで、重複は不可。各サイトの HTTPS の検索URLで、イオシスの `t=g` とじゃんぱらの `KEYWORDS` が空のものは不可。検索ワードとサイトが空なら1件以上必要 | No |
| required_keywords | [ string ], <br>**Default:** [] | 必須語。各255文字以内。前後の空白を除き、空と重複を除いて保存する | No |
| negative_keywords | [ string ], <br>**Default:** [] | 除外語。必須語と同じ制約 | No |
| min_price | integer or null | 価格の下限。null は下限なし | No |
| max_price | integer or null | 価格の上限。null は上限なし。下限より小さくできない | No |

#### ProductMonitoring.CrawlStatus Schema

収集設定のサイトごとの取得の状況

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| platform | string | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory` | Yes |
| last_succeeded_at | dateTime or null | そのサイトの検索結果URLをすべて取得できた最後の日時。まだ無いときは null | Yes |
| last_failed_at | dateTime or null | 最後に取得に失敗した日時。成功しても消さない。まだ無いときは null | Yes |
| failing | boolean | 最後の成功より後に失敗しているか | Yes |
| stalled | boolean | 有効な設定で失敗中のまま、最後の成功（一度も成功していなければ初めて一覧ジョブを積んだ時刻）から取得間隔の3倍（最低1時間）が経ったか。収集設定を保存した後は、保存した後に失敗するまで false で、保存した時刻からも数え直す | Yes |

#### ProductMonitoring.DailyMarketPrice Schema

日次相場

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | 日次相場の id | Yes |
| date | date | 日付 | Yes |
| average_transaction_price | integer or null | 平均取引価格。取引がなければ null | Yes |
| median_transaction_price | integer or null | 取引価格の中央値。件数が偶数なら中央の2件の平均を四捨五入する。取引がないか、この項目を足す前の集計のままなら null | Yes |
| lowest_transaction_price | integer or null | 最安取引価格。null の意味は `median_transaction_price` と同じ | Yes |
| highest_transaction_price | integer or null | 最高取引価格。null の意味は `median_transaction_price` と同じ | Yes |
| transaction_count | integer | 取引件数 | Yes |
| created_at | dateTime | 作成日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |
| monitor_id | long | モニターの id | Yes |

#### ProductMonitoring.DailyMarketPriceList Schema

日次相場の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| daily_market_prices | [ [ProductMonitoring.DailyMarketPrice](#productmonitoringdailymarketprice-schema) ] | 日次相場。モニターの id と日付の順 | Yes |

#### ProductMonitoring.DisplayedExcludedListing Schema

表示用の項目を付けた除外した出品。名前・商品ページ・画像は、同じ出品（`platform` と `external_id` の組）の収集結果のうち id が最も大きい行から引く

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | 除外した出品の id | Yes |
| platform | string | サイト | Yes |
| external_id | string | サイト上の出品ID | Yes |
| created_at | dateTime | 除外した日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |
| name | string or null | 出品名。同じ出品の収集結果が残っていなければ null | Yes |
| product_url | string or null | 出品URL。同じ出品の収集結果が残っていなければ null | Yes |
| thumbnail_url | string or null | サムネイルURL。無いとき、または同じ出品の収集結果が残っていなければ null | Yes |

#### ProductMonitoring.ExcludedListing Schema

除外した出品

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | 除外した出品の id | Yes |
| platform | string | サイト | Yes |
| external_id | string | サイト上の出品ID | Yes |
| created_at | dateTime | 除外した日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |

#### ProductMonitoring.ExcludedListingList Schema

除外した出品の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| excluded_listings | [ [ProductMonitoring.DisplayedExcludedListing](#productmonitoringdisplayedexcludedlisting-schema) ] | 除外した出品。id の新しい順 | Yes |

#### ProductMonitoring.ExcludedListingRequest Schema

除外する出品の登録内容

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| platform | string | サイト。`mercari`、`iosys`、`janpara`、`yahoo_fleamarket`、`yahoo_auction`、`treasure_factory` のいずれか | Yes |
| external_id | string | サイト上の出品ID。前後の空白を除いて1〜255文字 | Yes |

#### ProductMonitoring.ExcludedSeller Schema

除外する出品者

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | 除外する出品者の id | Yes |
| platform | string | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction` | Yes |
| seller_id | string | サイト上の出品者ID | Yes |
| created_at | dateTime | 登録日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |

#### ProductMonitoring.ExcludedSellerList Schema

除外する出品者の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| excluded_sellers | [ [ProductMonitoring.ExcludedSeller](#productmonitoringexcludedseller-schema) ] | 除外する出品者。id の新しい順 | Yes |

#### ProductMonitoring.ExcludedSellerRequest Schema

除外する出品者の登録内容

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| platform | string | サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction` のいずれか | Yes |
| seller_id | string | サイト上の出品者ID。英数字と `_`・`.`・`-` で255文字以内。前後の空白を除き、大文字小文字を区別してそのまま保存する | Yes |

#### ProductMonitoring.Monitor Schema

モニター

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| id | long | モニターの id | Yes |
| name | string | 名前。1〜255文字 | Yes |
| enabled | boolean | 最安値の通知評価を行うか | Yes |
| newest_notification_enabled | boolean | 新着の通知評価を行うか | Yes |
| required_keywords | [ string ] | 必須語 | Yes |
| negative_keywords | [ string ] | 除外語 | Yes |
| min_price | integer or null | 価格の下限。下限なしは null | Yes |
| max_price | integer or null | 価格の上限。上限なしは null | Yes |
| created_at | dateTime | 作成日時 | Yes |
| updated_at | dateTime | 更新日時 | Yes |

#### ProductMonitoring.MonitorCrawlResultList Schema

モニターに合う収集結果。`sale_status`・`sort`・`page` のいずれかを指定したときは詳細の1ページ、どれも無いときは一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| crawl_results | [ [ProductMonitoring.CrawlResult](#productmonitoringcrawlresult-schema) ] | 収集結果。同じ出品は1件。一覧は新着順の最大8件で、売れた日が無い売り切れを含まない。詳細は指定した並びの最大24件で、売れた日が無い売り切れは新着順の末尾に含む | Yes |
| page | integer or null | 詳細のページ。1から。一覧のときは null | Yes |
| per_page | integer or null | 詳細の1ページの件数。24。一覧のときは null | Yes |
| has_more | boolean or null | 詳細で、同じ条件の次のページがあるか。一覧のときは null | Yes |

#### ProductMonitoring.MonitorList Schema

モニターの一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| monitors | [ [ProductMonitoring.Monitor](#productmonitoringmonitor-schema) ] | モニター。id の新しい順 | Yes |
| discord_configured | boolean | 通知先が使える形で設定されているか | Yes |

#### ProductMonitoring.MonitorRequest Schema

モニターの登録・更新の内容。更新でも、省略した項目は既定値で保存する

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| name | string | 名前。空白だけは不可 | Yes |
| enabled | boolean, <br>**Default:** false | 最安値の通知評価を行うか | No |
| newest_notification_enabled | boolean, <br>**Default:** false | 新着の通知評価を行うか | No |
| required_keywords | [ string ], <br>**Default:** [] | 必須語。各255文字以内。前後の空白を除き、空と重複を除いて保存する | No |
| negative_keywords | [ string ], <br>**Default:** [] | 除外語。必須語と同じ制約 | No |
| min_price | integer or null | 価格の下限。null は下限なし | No |
| max_price | integer or null | 価格の上限。null は上限なし。下限より小さくできない | No |

#### ProductMonitoring.MonitorSummary Schema

販売中の最安値と直近30日の平均取引価格

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| lowest_price | integer or null | 一覧の8件の外も含めた販売中の最安値。該当がなければ null | Yes |
| recent_average_transaction_price | integer or null | 保存した日次相場の最も新しい日までの30日間の平均取引価格。日ごとの平均を取引件数で重み付けする。該当がなければ null | Yes |

#### ProductMonitoring.SaleStatus Schema

販売状態。`all`（すべて）、`on_sale`（販売中。`sold` が false）、`sold`（売り切れ。`sold` が true）

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| ProductMonitoring.SaleStatus | string, <br>**Available values:** "all", "on_sale", "sold" | 販売状態。`all`（すべて）、`on_sale`（販売中。`sold` が false）、`sold`（売り切れ。`sold` が true） |  |

#### ProductMonitoring.TransactionList Schema

取引の一覧

| Name | Type | Description | Required |
| ---- | ---- | ----------- | -------- |
| transactions | [ [ProductMonitoring.CrawlResult](#productmonitoringcrawlresult-schema) ] | 抽出条件に合い、売れた日が期間内の収集結果。売れた日の新しい順 | Yes |
