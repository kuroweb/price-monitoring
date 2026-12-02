# テーブル定義

BFF / batch のテーブルを読む開発者向けに、カラムの意味を示すリファレンス。Provider の DB は対象外。
型・NULL・既定値・インデックス・外部キーの物理定義は [schema.rb](../../../volumes/backend/db/schema.rb) が正本なので、ここには書かない。テーブル間の関連の意味と ER 図は各機能の文書（[商品モニタリングの DB](../../features/product-monitoring/database.md)・[Backmarket モニタリングの DB](../../features/backmarket-monitoring/database.md)）に置く。
どのテーブルにもある `id`・`created_at`・`updated_at` は Rails の標準の意味なので省く。

## backmarket_monitoring_watch_results

1行は、出品を取得した時点の収集結果。保存の規則は [Backmarket モニタリングの内部仕様](../../features/backmarket-monitoring/internal-spec.md#保存) を参照する。

| カラム | 意味 |
| --- | --- |
| watch_target_id | 取得した収集設定（`backmarket_monitoring_watch_targets`） |
| listing_id | Backmarket の出品ID |
| name | 商品名 |
| description | 構成（CPU・容量・メモリなど） |
| grade | グレード |
| price | 価格（円） |
| stock | 在庫数 |
| product_url | 商品ページの URL |
| crawled_at | 取得した日時 |

## backmarket_monitoring_watch_targets

1行は、出品者とモデルの組からなる収集設定。

| カラム | 意味 |
| --- | --- |
| name | 名前 |
| seller_url | 出品者ページの URL |
| merchant_id | 検索 API で出品者を絞る数値ID。出品者ページから読むまでは NULL |
| models | モデル名の配列（小文字） |
| enabled | 定期取得するか |
| crawl_interval_minutes | 取得間隔（分） |
| crawl_enqueued_at | 定期取得で最後に同期ジョブを積んだ日時 |

## product_monitoring_crawl_results

1行は、収集設定がサイトから集めた収集結果。保存の規則は [商品モニタリングの内部仕様](../../features/product-monitoring/internal-spec.md#取得して保存する) を参照する。

| カラム | 意味 |
| --- | --- |
| crawl_setting_id | 集めた収集設定（`product_monitoring_crawl_settings`） |
| platform | サイト |
| external_id | サイト上の出品ID。`platform` との組で出品を表す |
| name | 出品名 |
| product_url | 商品ページの URL |
| thumbnail_url | サムネイルの URL |
| price | 価格（円） |
| buyout_price | 即決価格 |
| sold | 販売状態。true は売り切れ、false は販売中、NULL は不明 |
| sold_at | 売れた日 |
| ends_at | 終了日時 |
| recency_at | 新着順に並べる時刻 |
| seller_id | サイト上の出品者ID。分からないときは NULL |

## product_monitoring_crawl_settings

1行は、収集結果を集める収集設定。

| カラム | 意味 |
| --- | --- |
| name | 名前 |
| enabled | 定期取得するか |
| search_keyword | 検索ワード |
| platforms | 検索ワードで検索するサイトの配列 |
| search_urls | 検索結果URLの配列 |
| required_keywords | 保存条件の必須語の配列 |
| negative_keywords | 保存条件の除外語の配列 |
| min_price | 保存条件の価格の下限。NULL は下限なし |
| max_price | 保存条件の価格の上限。NULL は上限なし |
| crawl_interval_minutes | 取得間隔（分） |
| crawl_enqueued_at | 定期取得で最後に一覧ジョブを積んだ日時 |

## product_monitoring_daily_market_prices

1行は、`product_monitoring_monitors` の1行の1日分の日次相場。

| カラム | 意味 |
| --- | --- |
| monitor_id | 集計の対象（`product_monitoring_monitors`） |
| date | 日付 |
| average_transaction_price | 平均取引価格。取引が無い日は NULL |
| transaction_count | 取引件数 |

## product_monitoring_excluded_listings

1行は、除外した出品。

| カラム | 意味 |
| --- | --- |
| platform | サイト |
| external_id | サイト上の出品ID |

## product_monitoring_excluded_sellers

1行は、除外する出品者。

| カラム | 意味 |
| --- | --- |
| platform | サイト |
| seller_id | サイト上の出品者ID。大文字小文字を区別して照合する |

## product_monitoring_monitors

1行は、抽出条件で収集結果を選ぶ設定（[GLOSSARY.md](../../../GLOSSARY.md) の monitor）。

| カラム | 意味 |
| --- | --- |
| name | 名前 |
| enabled | 最安値の通知評価を行うか |
| required_keywords | 抽出条件の必須語の配列 |
| negative_keywords | 抽出条件の除外語の配列 |
| min_price | 抽出条件の価格の下限。NULL は下限なし |
| max_price | 抽出条件の価格の上限。NULL は上限なし |
| last_lowest_signature | 最安値通知の基準。形式は [商品モニタリングの内部仕様](../../features/product-monitoring/internal-spec.md#通知の評価) を参照する |
| newest_notification_enabled | 新着の通知評価を行うか |
| newest_notified_until | 新着通知で評価済みの範囲の終わり |

## users

1行は、BFF にログインした会員。

| カラム | 意味 |
| --- | --- |
| name | 名前 |
| email | メールアドレス |
| provider_name | ログインに使った OIDC Provider の名前 |
| provider_uid | Provider での会員の識別子 |
