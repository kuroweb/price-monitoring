import type { ReactNode } from 'react'

import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Page from '@/app/product-monitoring/monitors/[id]/page'
import { getDailyMarketPrices } from '@/features/product-monitoring/api/dailyMarketPrices'
import {
  getMonitorTransactions,
  getMonitorCrawlResults,
  getMonitorSummary,
  getMonitors,
} from '@/features/product-monitoring/api/monitors'
import type { Monitor } from '@/features/product-monitoring/api/types'
import { render } from '@/tests/render'

vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND') } }))
vi.mock('@/components/layouts/Layout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('@/components/ui/Tabs', () => ({ default: () => null }))
vi.mock('@/features/product-monitoring/api/dailyMarketPrices', () => ({ getDailyMarketPrices: vi.fn() }))
vi.mock('@/features/product-monitoring/api/monitors', () => ({
  getMonitors: vi.fn(),
  getMonitorCrawlResults: vi.fn(),
  getMonitorSummary: vi.fn(),
  getMonitorTransactions: vi.fn(),
}))
vi.mock('@/features/product-monitoring/components/MonitorDetail', () => ({
  default: ({ summary, crawlResults, dailyMarketPrices, transactions }: { summary: unknown; crawlResults: unknown; dailyMarketPrices: unknown; transactions: unknown }) => (
    <div>summary:{JSON.stringify(summary)};crawlResults:{JSON.stringify(crawlResults)};dailyMarketPrices:{JSON.stringify(dailyMarketPrices)};transactions:{JSON.stringify(transactions)}</div>
  ),
}))

const noStatistics = { medianTransactionPrice: null, lowestTransactionPrice: null, highestTransactionPrice: null }
const timestamps = { createdAt: '2026-11-20T09:00:00.000+09:00', updatedAt: '2026-11-20T09:00:00.000+09:00' }
const monitor: Monitor = {
  id: 1, name: 'iPad', enabled: false, newestNotificationEnabled: false,
  requiredKeywords: [], negativeKeywords: [], minPrice: null, maxPrice: null,
  ...timestamps,
}
const summary = { lowestPrice: 28000, recentAverageTransactionPrice: 30000 }

const loadPage = (id: string, searchParams = {}) =>
  Page({ params: Promise.resolve({ id }), searchParams: Promise.resolve(searchParams) })

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getMonitors).mockResolvedValue({
    data: { monitors: [monitor], discordConfigured: false }, status: 200, error: null,
  })
  vi.mocked(getMonitorCrawlResults).mockResolvedValue({
    data: { crawlResults: [], page: 1, perPage: 24, hasMore: false }, status: 200, error: null,
  })
  vi.mocked(getMonitorSummary).mockResolvedValue({ data: summary, status: 200, error: null })
  vi.mocked(getDailyMarketPrices).mockResolvedValue({ data: { dailyMarketPrices: [] }, status: 200, error: null })
})

describe('商品モニタリング詳細ページ', () => {
  it('不正なIDと存在しない設定を404にする', async () => {
    await expect(loadPage('abc')).rejects.toThrow('NOT_FOUND')
    await expect(loadPage('2')).rejects.toThrow('NOT_FOUND')
  })

  it('販売中の収集結果と相場の取得失敗を部分障害として表示する', async () => {
    vi.mocked(getMonitorCrawlResults).mockRejectedValueOnce(new Error('network'))
    vi.mocked(getDailyMarketPrices).mockResolvedValueOnce({ data: null, status: 500, error: null })
    render(await loadPage('1'))
    expect(screen.getByText(`summary:${JSON.stringify(summary)};crawlResults:null;dailyMarketPrices:null;transactions:[]`)).toBeInTheDocument()
  })

  it('最安値と平均取引価格の取得に失敗しても、収集結果と日次相場を表示すること', async () => {
    vi.mocked(getMonitorSummary).mockRejectedValueOnce(new Error('network'))
    render(await loadPage('1'))
    expect(getMonitorSummary).toHaveBeenCalledWith(1)
    expect(screen.getByText('summary:null;crawlResults:[];dailyMarketPrices:[];transactions:[]')).toBeInTheDocument()
  })

  it('取引商品の取得に失敗しても日次相場を表示する', async () => {
    vi.mocked(getDailyMarketPrices).mockResolvedValueOnce({
      data: { dailyMarketPrices: [{ id: 2, monitorId: 1, date: '2026-11-09', averageTransactionPrice: 30000, transactionCount: 1, ...noStatistics, ...timestamps }] },
      status: 200, error: null,
    })
    vi.mocked(getMonitorTransactions).mockRejectedValueOnce(new Error('network'))
    render(await loadPage('1'))
    expect(screen.getByText(/dailyMarketPrices:\[.*transactions:null/)).toBeInTheDocument()
    expect(getMonitorCrawlResults).toHaveBeenCalledWith(1, { saleStatus: 'all', sort: 'newest', page: 1 })
    expect(getMonitorTransactions).toHaveBeenCalledWith(1, { startDate: '2026-11-09', endDate: '2026-11-09' })
  })

  it('設定の取得自体に失敗した場合は404として扱わない', async () => {
    vi.mocked(getMonitors).mockResolvedValueOnce({ data: null, status: 500, error: null })
    await expect(loadPage('1')).rejects.toThrow('モニターを取得できませんでした')
  })

  it('古い日次相場が残っていても直近1年だけの商品を取得する', async () => {
    vi.mocked(getDailyMarketPrices).mockResolvedValueOnce({
      data: { dailyMarketPrices: [
        { id: 1, monitorId: 1, date: '2025-11-09', averageTransactionPrice: 100, transactionCount: 1, ...noStatistics, ...timestamps },
        { id: 2, monitorId: 1, date: '2025-11-10', averageTransactionPrice: 200, transactionCount: 1, ...noStatistics, ...timestamps },
        { id: 3, monitorId: 1, date: '2026-11-09', averageTransactionPrice: 300, transactionCount: 1, ...noStatistics, ...timestamps },
      ] }, status: 200, error: null,
    })
    vi.mocked(getMonitorTransactions).mockResolvedValueOnce({ data: { transactions: [] }, status: 200, error: null })
    render(await loadPage('1'))
    expect(getMonitorTransactions).toHaveBeenCalledWith(1, { startDate: '2025-11-10', endDate: '2026-11-09' })
  })

  it('アドレスの販売状態・並び・ページで収集結果を取得し、不正な値は初期値として扱う', async () => {
    await loadPage('1', { sale_status: 'on_sale', sort: 'price_asc', page: '3' })
    expect(getMonitorCrawlResults).toHaveBeenLastCalledWith(1, { saleStatus: 'on_sale', sort: 'price_asc', page: 3 })

    await loadPage('1', { sale_status: 'nope', sort: 'nope', page: '0' })
    expect(getMonitorCrawlResults).toHaveBeenLastCalledWith(1, { saleStatus: 'all', sort: 'newest', page: 1 })
  })
})
