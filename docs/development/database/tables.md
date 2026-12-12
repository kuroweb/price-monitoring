# テーブル定義

BFF / batch のテーブルのカラム・インデックス・外部キーと、各カラムの意味を確認する開発者向けのリファレンス。Provider の DB は対象外。
物理定義の一次情報は [schema.rb](../../../volumes/backend/db/schema.rb) で、この文書はその写しに意味の列を足したもの。migration で schema.rb が変わったら、同じ変更でこの文書も直す。テーブル間の関連の意味と ER 図は各機能の文書（[商品モニタリングの DB](../../features/product-monitoring/database.md)・[Backmarket モニタリングの DB](../../features/backmarket-monitoring/database.md)）に置く。

## backmarket_monitoring_watch_results

Backmarket モニタリングの収集結果を持つ。収集設定と出品（`listing_id`）の組ごとの履歴で、取得した値が前回から変わったときだけ行を足す。収集結果の画面と変化通知が読む。保存の規則は [Backmarket モニタリングの内部仕様](../../features/backmarket-monitoring/internal-spec.md#保存) を参照する。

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

Backmarket モニタリングの収集設定を持つ。出品者ページの URL とモデルの組で取得先を決め、定期取得は取得間隔と最後に同期ジョブを積んだ日時から、同期する収集設定を選ぶ。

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

商品モニタリングの収集結果を持つ。収集設定がサイトから集めた出品の名前・価格・販売状態などで、収集設定と出品ID（`crawl_setting_id` と `external_id`）の組で一意。表示・最安値通知・新着通知・日次相場の集計は、全収集設定の行から抽出条件で選んで読む。保存の規則は [商品モニタリングの内部仕様](../../features/product-monitoring/internal-spec.md#保存) を参照する。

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

商品モニタリングの収集設定を持つ。検索ワードとサイト、または検索結果URLで取得先を決め、保存条件（必須語・除外語・価格帯）に合う出品だけを収集結果に保存する。定期取得は取得間隔と最後に一覧ジョブを積んだ日時から、取得する収集設定を選ぶ。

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
| required_keywords_text | text |  |  | 必須語の入力欄の表記。入力したダブルクォートを画面に戻すためのもので、照合には使わない。NULL は表記の保存前 |
| negative_keywords_text | text |  |  | 除外語の入力欄の表記。required_keywords_text と同じ扱い |

### インデックス

なし

## product_monitoring_crawl_statuses

商品モニタリングの取得の状況を持つ。一覧の取得はサイトごとのジョブなので、収集設定とサイトの組で一意。一覧ジョブを積むときに行を作り、ジョブが最終成功日時と最後に失敗した日時を更新する。失敗の原因はログで追うので持たない。収集設定の画面と、取得の失敗の Discord 通知が読む。記録の規則は [商品モニタリングの内部仕様](../../features/product-monitoring/internal-spec.md#取得の状況) を参照する。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| crawl_setting_id | bigint | NOT NULL | FK → `product_monitoring_crawl_settings.id` | 収集設定 |
| platform | string | NOT NULL |  | サイト |
| last_succeeded_at | datetime |  |  | そのサイトの検索結果URLをすべて取得できた最後の日時。NULL はまだ成功していない |
| last_failed_at | datetime |  |  | 最後に取得に失敗した日時。成功しても消さない |
| failure_notified_at | datetime |  |  | 取得の失敗を Discord に通知した日時。復旧を通知したら NULL に戻す |
| created_at | datetime | NOT NULL |  | 初めて一覧ジョブを積んだ日時。一度も成功していないサイトは、ここから成功していない時間を数える |
| updated_at | datetime | NOT NULL |  | 更新日時 |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| idx_on_crawl_setting_id_platform_04625c9807 | crawl_setting_id, platform | unique |

## product_monitoring_daily_market_prices

商品モニタリングの日次相場を持つ。モニターごと・日ごとの平均取引価格と取引件数で、`monitor_id` と `date` の組で一意。毎日の集計と画面からの集計で作り直し、詳細画面の日次相場と一覧の直近の平均取引価格が読む。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| date | date | NOT NULL |  | 日付 |
| average_transaction_price | integer |  | NULL を許す | 平均取引価格。取引が無い日は NULL |
| transaction_count | integer | NOT NULL | default `0` | 取引件数 |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| monitor_id | bigint | NOT NULL | FK → `product_monitoring_monitors.id` | 集計したモニター |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| idx_on_monitor_id_date_df939332ac | monitor_id, date | unique |
| index_product_monitoring_daily_market_prices_on_monitor_id | monitor_id |  |

## product_monitoring_excluded_listings

利用者が収集結果のカードから除外した出品を持つ。サイトと出品ID（`platform` と `external_id`）の組で一意で、どの収集設定にも属さない。収集結果の表示・通知・日次相場の集計で、この組に一致する収集結果を外すのに使う。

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

利用者が登録した、除外する出品者を持つ。サイトと出品者ID（`platform` と `seller_id`）の組で一意で、どの設定にも属さない。収集結果の表示・通知・日次相場の集計で、この出品者の収集結果を外すのに使う。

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

モニターを持つ。抽出条件（必須語・除外語・価格帯）で、全収集設定の収集結果から見たい商品を選ぶ。最安値通知・新着通知を評価するかと、それぞれの評価の基準（前回の最安値、評価済みの範囲）もここに持つ。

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
| last_lowest_signature | string |  |  | 最安値通知の基準。形式は [商品モニタリングの内部仕様](../../features/product-monitoring/internal-spec.md#通知) を参照する |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| newest_notification_enabled | boolean | NOT NULL | default `false` | 新着の通知評価を行うか |
| newest_notified_until | datetime |  |  | 新着通知で評価済みの範囲の終わり |
| required_keywords_text | text |  |  | 必須語の入力欄の表記。入力したダブルクォートを画面に戻すためのもので、照合には使わない。NULL は表記の保存前 |
| negative_keywords_text | text |  |  | 除外語の入力欄の表記。required_keywords_text と同じ扱い |

### インデックス

なし

## users

BFF にログインした会員を持つ。認証は Provider が行い、BFF は Provider の名前と識別子（`provider_name` と `provider_uid`）の組で会員を一意に引く。

### カラム

| カラム | 型 | NULL | 備考 | 意味 |
| --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | PK | ID |
| name | text |  |  | 名前 |
| created_at | datetime | NOT NULL |  | 作成日時 |
| updated_at | datetime | NOT NULL |  | 更新日時 |
| email | string | NOT NULL | default `""` | メールアドレス |
| provider_name | string | NOT NULL | default `""` | ログインに使った Provider の名前 |
| provider_uid | string | NOT NULL | default `""` | Provider での会員の識別子 |

### インデックス

| 名前 | カラム | 備考 |
| --- | --- | --- |
| index_users_on_email | email |  |
| index_users_on_provider_name_and_provider_uid | provider_name, provider_uid | unique |
