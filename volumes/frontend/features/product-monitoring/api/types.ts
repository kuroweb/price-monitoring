import type { ApiQuery, ApiSchema } from '@/lib/api-schema'

export type CrawlSetting = ApiSchema<'ProductMonitoring.CrawlSetting'>
export type GetCrawlSettings = ApiSchema<'ProductMonitoring.CrawlSettingList'>
// フォームは省略せず全項目を送るので、既定値のある任意項目も必須にする
export type CrawlSettingInput = Required<ApiSchema<'ProductMonitoring.CrawlSettingRequest'>>

export type CrawlResult = ApiSchema<'ProductMonitoring.CrawlResult'>
export type GetCrawlResults = ApiSchema<'ProductMonitoring.CrawlResultList'>
export type GetCrawlResultsParams = ApiQuery<'CrawlResults_list'>
export type SearchCrawlResultsParams = Required<
  ApiSchema<'ProductMonitoring.CrawlResultSearchRequest'>
>
export type SearchCrawlResultsPage = ApiSchema<'ProductMonitoring.CrawlResultPage'>

export type Monitor = ApiSchema<'ProductMonitoring.Monitor'>
export type GetMonitors = ApiSchema<'ProductMonitoring.MonitorList'>
export type MonitorInput = Required<ApiSchema<'ProductMonitoring.MonitorRequest'>>
export type ExtractionCriteria = Pick<
  MonitorInput,
  'requiredKeywords' | 'negativeKeywords' | 'minPrice' | 'maxPrice'
>
export type GetMonitorCrawlResults = ApiSchema<'ProductMonitoring.MonitorCrawlResultList'>
export type GetMonitorCrawlResultsParams = ApiQuery<'Monitors_crawlResults'>
export type MonitorSaleStatus = ApiSchema<'ProductMonitoring.SaleStatus'>
export type MonitorCrawlResultSort = ApiSchema<'ProductMonitoring.CrawlResultSort'>
export type GetMonitorSummary = ApiSchema<'ProductMonitoring.MonitorSummary'>
export type GetMonitorTransactions = ApiSchema<'ProductMonitoring.TransactionList'>
export type GetMonitorTransactionsParams = ApiQuery<'Monitors_transactions'>

export type GetTodayOverview = ApiSchema<'ProductMonitoring.TodayOverview'>
export type TodayPriceDrop = ApiSchema<'ProductMonitoring.TodayPriceDrop'>
export type TodayNewArrival = ApiSchema<'ProductMonitoring.TodayNewArrival'>

export type DailyMarketPrice = ApiSchema<'ProductMonitoring.DailyMarketPrice'>
export type GetDailyMarketPrices = ApiSchema<'ProductMonitoring.DailyMarketPriceList'>

export type ExcludedSeller = ApiSchema<'ProductMonitoring.ExcludedSeller'>
export type GetExcludedSellers = ApiSchema<'ProductMonitoring.ExcludedSellerList'>
export type ExcludedSellerInput = ApiSchema<'ProductMonitoring.ExcludedSellerRequest'>

export type ExcludedListing = ApiSchema<'ProductMonitoring.ExcludedListing'>
export type DisplayedExcludedListing = ApiSchema<'ProductMonitoring.DisplayedExcludedListing'>
export type GetExcludedListings = ApiSchema<'ProductMonitoring.ExcludedListingList'>
export type ExcludedListingInput = ApiSchema<'ProductMonitoring.ExcludedListingRequest'>
