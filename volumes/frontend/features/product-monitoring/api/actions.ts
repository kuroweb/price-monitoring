'use server'

import * as CrawlResultApi from './crawlResults'
import * as CrawlApi from './crawlSettings'
import * as DailyMarketPriceApi from './dailyMarketPrices'
import * as ExcludedListingApi from './excludedListings'
import * as ExcludedSellerApi from './excludedSellers'
import * as MonitorApi from './monitors'

import type {
  GetMonitorTransactionsParams,
  GetMonitorCrawlResultsParams,
  GetCrawlResultsParams,
} from './types'

export async function getCrawlSettings() {
  return CrawlApi.getCrawlSettings()
}

export async function getCrawlSetting(id: number) {
  return CrawlApi.getCrawlSetting(id)
}

export async function getCrawlResults(params?: GetCrawlResultsParams) {
  return CrawlResultApi.getCrawlResults(params)
}

export async function getDailyMarketPrices() {
  return DailyMarketPriceApi.getDailyMarketPrices()
}

export async function getMonitorTransactions(
  id: number,
  params: GetMonitorTransactionsParams,
) {
  return MonitorApi.getMonitorTransactions(id, params)
}

export async function getMonitors() {
  return MonitorApi.getMonitors()
}

export async function getMonitorCrawlResults(id: number, params?: GetMonitorCrawlResultsParams) {
  return MonitorApi.getMonitorCrawlResults(id, params)
}

export async function getMonitorSummary(id: number) {
  return MonitorApi.getMonitorSummary(id)
}

export async function getExcludedSellers() {
  return ExcludedSellerApi.getExcludedSellers()
}

export async function getExcludedListings() {
  return ExcludedListingApi.getExcludedListings()
}
