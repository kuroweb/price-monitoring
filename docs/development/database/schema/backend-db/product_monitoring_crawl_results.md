# product_monitoring_crawl_results

## Description

商品モニタリングの収集結果を持つ。収集設定がサイトから集めた出品の名前・価格・販売状態などで、収集設定と出品ID（`crawl_setting_id` と `external_id`）の組で一意。表示・最安値通知・新着通知・日次相場の集計は、全収集設定の行から抽出条件で選んで読む。保存の規則は商品モニタリングの内部仕様の「保存」を参照する。

<details>
<summary><strong>Table Definition</strong></summary>

```sql
CREATE TABLE `product_monitoring_crawl_results` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `crawl_setting_id` bigint NOT NULL COMMENT '集めた収集設定',
  `platform` varchar(255) NOT NULL COMMENT 'サイト',
  `external_id` varchar(255) NOT NULL COMMENT 'サイト上の出品ID。`platform` との組で出品を表す',
  `name` varchar(255) NOT NULL COMMENT '出品名',
  `product_url` text NOT NULL COMMENT '商品ページの URL',
  `thumbnail_url` text COMMENT 'サムネイルの URL',
  `price` int NOT NULL DEFAULT '0' COMMENT '価格（円）',
  `buyout_price` int DEFAULT NULL COMMENT '即決価格',
  `sold` tinyint(1) DEFAULT NULL COMMENT '販売状態。true は売り切れ、false は販売中、NULL は不明',
  `sold_at` datetime(6) DEFAULT NULL COMMENT '売れた日',
  `ends_at` datetime(6) DEFAULT NULL COMMENT '終了日時',
  `created_at` datetime(6) NOT NULL COMMENT '初めて保存した日時。新着通知の範囲はこの日時で区切る',
  `updated_at` datetime(6) NOT NULL,
  `recency_at` datetime(6) DEFAULT NULL COMMENT '新着順に並べる時刻',
  `seller_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'サイト上の出品者ID。分からないときは NULL',
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_on_crawl_setting_id_external_id_a6fd3476b8` (`crawl_setting_id`,`external_id`),
  KEY `index_product_monitoring_crawl_results_on_crawl_setting_id` (`crawl_setting_id`),
  KEY `index_product_monitoring_crawl_results_on_created_at` (`created_at`),
  KEY `index_product_monitoring_crawl_results_on_external_id` (`external_id`),
  KEY `idx_on_platform_seller_id_014862945a` (`platform`,`seller_id`),
  KEY `idx_product_monitoring_crawl_results_price_id_desc` (`price` DESC,`id` DESC),
  KEY `index_product_monitoring_crawl_results_on_price_and_id` (`price`,`id` DESC),
  KEY `index_product_monitoring_crawl_results_on_recency_at_and_id` (`recency_at` DESC,`id` DESC),
  KEY `index_product_monitoring_crawl_results_on_recency_at` (`recency_at`),
  KEY `idx_monitoring_crawl_results_lowest_price` (`sold`,`price`,`id`),
  CONSTRAINT `fk_rails_88eab5fb9c` FOREIGN KEY (`crawl_setting_id`) REFERENCES `product_monitoring_crawl_settings` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='商品モニタリングの収集結果を持つ。収集設定がサイトから集めた出品の名前・価格・販売状態などで、収集設定と出品ID（`crawl_setting_id` と `external_id`）の組で一意。表示・最安値通知・新着通知・日次相場の集計は、全収集設定の行から抽出条件で選んで読む。保存の規則は商品モニタリングの内部仕様の「保存」を参照する。'
```

</details>

## Columns

| Name | Type | Default | Nullable | Extra Definition | Parents | Comment |
| ---- | ---- | ------- | -------- | ---------------- | ------- | ------- |
| id | bigint |  | false | auto_increment |  |  |
| crawl_setting_id | bigint |  | false |  | [product_monitoring_crawl_settings](product_monitoring_crawl_settings.md) | 集めた収集設定 |
| platform | varchar(255) |  | false |  |  | サイト |
| external_id | varchar(255) |  | false |  |  | サイト上の出品ID。`platform` との組で出品を表す |
| name | varchar(255) |  | false |  |  | 出品名 |
| product_url | text |  | false |  |  | 商品ページの URL |
| thumbnail_url | text |  | true |  |  | サムネイルの URL |
| price | int | 0 | false |  |  | 価格（円） |
| buyout_price | int |  | true |  |  | 即決価格 |
| sold | tinyint(1) |  | true |  |  | 販売状態。true は売り切れ、false は販売中、NULL は不明 |
| sold_at | datetime(6) |  | true |  |  | 売れた日 |
| ends_at | datetime(6) |  | true |  |  | 終了日時 |
| created_at | datetime(6) |  | false |  |  | 初めて保存した日時。新着通知の範囲はこの日時で区切る |
| updated_at | datetime(6) |  | false |  |  |  |
| recency_at | datetime(6) |  | true |  |  | 新着順に並べる時刻 |
| seller_id | varchar(255) |  | true |  |  | サイト上の出品者ID。分からないときは NULL |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| fk_rails_88eab5fb9c | FOREIGN KEY | FOREIGN KEY (crawl_setting_id) REFERENCES product_monitoring_crawl_settings (id) |
| idx_on_crawl_setting_id_external_id_a6fd3476b8 | UNIQUE | UNIQUE KEY idx_on_crawl_setting_id_external_id_a6fd3476b8 (crawl_setting_id, external_id) |
| PRIMARY | PRIMARY KEY | PRIMARY KEY (id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| idx_monitoring_crawl_results_lowest_price | KEY idx_monitoring_crawl_results_lowest_price (sold, price, id) USING BTREE |
| idx_on_platform_seller_id_014862945a | KEY idx_on_platform_seller_id_014862945a (platform, seller_id) USING BTREE |
| idx_product_monitoring_crawl_results_price_id_desc | KEY idx_product_monitoring_crawl_results_price_id_desc (price, id) USING BTREE |
| index_product_monitoring_crawl_results_on_crawl_setting_id | KEY index_product_monitoring_crawl_results_on_crawl_setting_id (crawl_setting_id) USING BTREE |
| index_product_monitoring_crawl_results_on_created_at | KEY index_product_monitoring_crawl_results_on_created_at (created_at) USING BTREE |
| index_product_monitoring_crawl_results_on_external_id | KEY index_product_monitoring_crawl_results_on_external_id (external_id) USING BTREE |
| index_product_monitoring_crawl_results_on_price_and_id | KEY index_product_monitoring_crawl_results_on_price_and_id (price, id) USING BTREE |
| index_product_monitoring_crawl_results_on_recency_at | KEY index_product_monitoring_crawl_results_on_recency_at (recency_at) USING BTREE |
| index_product_monitoring_crawl_results_on_recency_at_and_id | KEY index_product_monitoring_crawl_results_on_recency_at_and_id (recency_at, id) USING BTREE |
| PRIMARY | PRIMARY KEY (id) USING BTREE |
| idx_on_crawl_setting_id_external_id_a6fd3476b8 | UNIQUE KEY idx_on_crawl_setting_id_external_id_a6fd3476b8 (crawl_setting_id, external_id) USING BTREE |

## Relations

```mermaid
erDiagram

"product_monitoring_crawl_results" }o--|| "product_monitoring_crawl_settings" : ""

"product_monitoring_crawl_results" {
  bigint id PK
  bigint crawl_setting_id FK
}
"product_monitoring_crawl_settings" {
  bigint id PK
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
