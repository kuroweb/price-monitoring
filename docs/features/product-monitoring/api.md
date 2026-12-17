# 商品モニタリングの API

商品モニタリングの API を確認する開発者向けに、この機能のエンドポイントを示す。

リンクは、OpenAPI から生成した API の一覧のうち、そのエンドポイントの説明へ移る。

## 収集設定

- [`GET /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settings)
- [`POST /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settings)
- [`GET /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settingsid)
- [`PUT /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringcrawl_settingsid)
- [`DELETE /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_settingsid)
- [`POST /api/v1/product_monitoring/crawl_settings/{id}/sync`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settingsidsync)

## 収集結果

- [`GET /api/v1/product_monitoring/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_results)
- [`POST /api/v1/product_monitoring/crawl_results/search`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_resultssearch)
- [`DELETE /api/v1/product_monitoring/crawl_results/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_resultsid)

## モニター

- [`GET /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitors)
- [`POST /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitors)
- [`PUT /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringmonitorsid)
- [`DELETE /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringmonitorsid)
- [`POST /api/v1/product_monitoring/monitors/{id}/aggregate_daily_market_prices`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitorsidaggregate_daily_market_prices)
- [`GET /api/v1/product_monitoring/monitors/{id}/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidcrawl_results)
- [`GET /api/v1/product_monitoring/monitors/{id}/summary`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidsummary)
- [`GET /api/v1/product_monitoring/monitors/{id}/transactions`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidtransactions)

## 日次相場

- [`GET /api/v1/product_monitoring/daily_market_prices`](../../development/api/schema/README.md#get-apiv1product_monitoringdaily_market_prices)

## 除外する出品者

- [`GET /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_sellers)
- [`POST /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_sellers)
- [`DELETE /api/v1/product_monitoring/excluded_sellers/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_sellersid)

## 除外した出品

- [`GET /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_listings)
- [`POST /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_listings)
- [`DELETE /api/v1/product_monitoring/excluded_listings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_listingsid)
