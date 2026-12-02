# テーブル定義

BFF / batch のテーブルのカラム・インデックス・外部キーと、各カラムの意味を確認する開発者向けのリファレンス。Provider の DB は対象外。
物理定義の一次情報は [schema.rb](../../../volumes/backend/db/schema.rb) で、この文書はその写しに意味の列を足したもの。migration で schema.rb が変わったら、同じ変更でこの文書も直す。テーブル間の関連の意味と ER 図は各機能の文書（[商品モニタリングの DB](../../features/product-monitoring/database.md)・[Backmarket モニタリングの DB](../../features/backmarket-monitoring/database.md)）に置く。

## backmarket_monitoring_watch_results

1行は、出品を取得した時点の収集結果。保存の規則は [Backmarket モニタリングの内部仕様](../../features/backmarket-monitoring/internal-spec.md#保存) を参照する。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| watch_target_id | bigint | NOT NULL | FK → `backmarket_monitoring_watch_targets.id` | 取得した収集設定 |
| listing_id | bigint | NOT NULL |  | Backmarket の出品ID |
| name | string | NOT NULL |  | 商品名 |
| description | string |  |  | 構成（CPU・容量・メモリなど） |
| grade | string |  |  | グレード |
| price | integer | NOT NULL |  | 価格（円） |
| stock | integer | NOT NULL |  | 在庫数 |
| product_url | string | NOT NULL |  | 商品ページの URL |
| crawled_at | datetime | NOT NULL |  | 取得した日時 |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| idx_backmarket_monitoring_watch_results_on_listing | watch_target_id, listing_id, crawled_at |  |
| index_backmarket_monitoring_watch_results_on_watch_target_id | watch_target_id |  |

## backmarket_monitoring_watch_targets

1行は、出品者とモデルの組からなる収集設定。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| name | string | NOT NULL |  | 名前 |
| seller_url | string | NOT NULL |  | 出品者ページの URL |
| merchant_id | integer |  |  | 検索 API で出品者を絞る数値ID。出品者ページから読むまでは NULL |
| models | json | NOT NULL | default `[]` | モデル名の配列（小文字） |
| enabled | boolean | NOT NULL | default `true` | 定期取得するか |
| crawl_interval_minutes | integer | NOT NULL | default `10` | 取得間隔（分） |
| crawl_enqueued_at | datetime |  |  | 定期取得で最後に同期ジョブを積んだ日時 |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |

### インデックス

なし

## product_monitoring_crawl_results

1行は、収集設定がサイトから集めた収集結果。保存の規則は [商品モニタリングの内部仕様](../../features/product-monitoring/internal-spec.md#取得して保存する) を参照する。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| crawl_setting_id | bigint | NOT NULL | FK → `product_monitoring_crawl_settings.id` | 集めた収集設定 |
| platform | string | NOT NULL |  | サイト |
| external_id | string | NOT NULL |  | サイト上の出品ID。`platform` との組で出品を表す |
| name | string | NOT NULL |  | 出品名 |
| product_url | text | NOT NULL |  | 商品ページの URL |
| thumbnail_url | text |  |  | サムネイルの URL |
| price | integer | NOT NULL | default `0` | 価格（円） |
| buyout_price | integer |  |  | 即決価格 |
| sold | boolean |  | NULL を許す | 販売状態。true は売り切れ、false は販売中、NULL は不明 |
| sold_at | datetime |  |  | 売れた日 |
| ends_at | datetime |  |  | 終了日時 |
| created_at | datetime | NOT NULL |  | 初めて保存した日時。新着通知の範囲はこの日時で区切る |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| recency_at | datetime |  | NULL を許す | 新着順に並べる時刻 |
| seller_id | string |  | NULL を許す。照合順序 `utf8mb4_bin` | サイト上の出品者ID。分からないときは NULL |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| idx_on_crawl_setting_id_external_id_a6fd3476b8 | crawl_setting_id, external_id | unique |
| index_product_monitoring_crawl_results_on_crawl_setting_id | crawl_setting_id |  |
| index_product_monitoring_crawl_results_on_created_at | created_at |  |
| index_product_monitoring_crawl_results_on_external_id | external_id |  |
| idx_on_platform_seller_id_014862945a | platform, seller_id |  |
| idx_product_monitoring_crawl_results_price_id_desc | price, id | 降順 |
| index_product_monitoring_crawl_results_on_price_and_id | price, id | id 降順 |
| index_product_monitoring_crawl_results_on_recency_at_and_id | recency_at, id | 降順 |
| index_product_monitoring_crawl_results_on_recency_at | recency_at |  |
| idx_monitoring_crawl_results_lowest_price | sold, price, id |  |

## product_monitoring_crawl_settings

1行は、収集結果を集める収集設定。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| name | string | NOT NULL |  | 名前 |
| enabled | boolean | NOT NULL | default `false` | 定期取得するか |
| search_keyword | string |  |  | 検索ワード |
| platforms | json | NOT NULL | default `[]` | 検索ワードで検索するサイトの配列 |
| search_urls | json | NOT NULL | default `[]` | 検索結果URLの配列 |
| required_keywords | json | NOT NULL | default `[]` | 保存条件の必須語の配列 |
| negative_keywords | json | NOT NULL | default `[]` | 保存条件の除外語の配列 |
| min_price | integer |  |  | 保存条件の価格の下限。NULL は下限なし |
| max_price | integer |  |  | 保存条件の価格の上限。NULL は上限なし |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| crawl_interval_minutes | integer | NOT NULL | default `10` | 取得間隔（分） |
| crawl_enqueued_at | datetime |  |  | 定期取得で最後に一覧ジョブを積んだ日時 |

### インデックス

なし

## product_monitoring_daily_market_prices

1行は、`product_monitoring_monitors` の1行の1日分の日次相場。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| date | date | NOT NULL |  | 日付 |
| average_transaction_price | integer |  | NULL を許す | 平均取引価格。取引が無い日は NULL |
| transaction_count | integer | NOT NULL | default `0` | 取引件数 |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| monitor_id | bigint | NOT NULL | FK → `product_monitoring_monitors.id` | 集計の対象 |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| idx_on_monitor_id_date_df939332ac | monitor_id, date | unique |
| index_product_monitoring_daily_market_prices_on_monitor_id | monitor_id |  |

## product_monitoring_excluded_listings

1行は、除外した出品。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| platform | string | NOT NULL |  | サイト |
| external_id | string | NOT NULL |  | サイト上の出品ID |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| idx_on_platform_external_id_3209f903bd | platform, external_id | unique |

## product_monitoring_excluded_sellers

1行は、除外する出品者。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| platform | string | NOT NULL |  | サイト |
| seller_id | string | NOT NULL | 照合順序 `utf8mb4_bin` | サイト上の出品者ID。大文字小文字を区別して照合する |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| idx_on_platform_seller_id_cb8d72eaac | platform, seller_id | unique |

## product_monitoring_monitors

1行は、抽出条件で収集結果を選ぶ設定（[GLOSSARY.md](../../../GLOSSARY.md) の monitor）。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| name | string | NOT NULL |  | 名前 |
| enabled | boolean | NOT NULL | default `false` | 最安値の通知評価を行うか |
| required_keywords | json | NOT NULL | default `[]` | 抽出条件の必須語の配列 |
| negative_keywords | json | NOT NULL | default `[]` | 抽出条件の除外語の配列 |
| min_price | integer |  |  | 抽出条件の価格の下限。NULL は下限なし |
| max_price | integer |  |  | 抽出条件の価格の上限。NULL は上限なし |
| last_lowest_signature | string |  |  | 最安値通知の基準。形式は [商品モニタリングの内部仕様](../../features/product-monitoring/internal-spec.md#通知の評価) を参照する |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| newest_notification_enabled | boolean | NOT NULL | default `false` | 新着の通知評価を行うか |
| newest_notified_until | datetime |  |  | 新着通知で評価済みの範囲の終わり |

### インデックス

なし

## users

1行は、BFF にログインした会員。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| name | text |  |  | 名前 |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| email | string | NOT NULL | default `""` | メールアドレス |
| provider_name | string | NOT NULL | default `""` | ログインに使った OIDC Provider の名前 |
| provider_uid | string | NOT NULL | default `""` | Provider での会員の識別子 |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| index_users_on_email | email |  |
| index_users_on_provider_name_and_provider_uid | provider_name, provider_uid | unique |
