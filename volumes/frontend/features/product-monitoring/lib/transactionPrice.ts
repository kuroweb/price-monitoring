import type { CrawlResult } from '@/features/product-monitoring/api/types'
import { formatYen } from '@/lib/format'

export const formatPrice = (price: number | null | undefined) => (price == null ? '—' : formatYen(price))

export type TransactionPriceSummary = {
  average: number
  median: number
  lowest: number
  highest: number
  count: number
}

export const summarizeTransactions = (transactions: CrawlResult[]): TransactionPriceSummary | null => {
  const count = transactions.length
  if (count === 0) return null

  const prices = transactions.map((item) => item.price).sort((a, b) => a - b)
  const middle = Math.floor(count / 2)
  return {
    average: Math.round(prices.reduce((sum, price) => sum + price, 0) / count),
    median: count % 2 === 1 ? prices[middle] : Math.round((prices[middle - 1] + prices[middle]) / 2),
    lowest: prices[0],
    highest: prices[count - 1],
    count,
  }
}

export const summarizeTransactionsByPlatform = (transactions: CrawlResult[]) =>
  [...new Set(transactions.map((item) => item.platform))]
    .map((platform) => ({
      platform,
      ...summarizeTransactions(transactions.filter((item) => item.platform === platform))!,
    }))
    .sort((a, b) => a.median - b.median)
