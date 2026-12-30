import type { ReactNode } from 'react'

import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Page from '@/app/product-monitoring/monitors/page'
import { getDailyMarketPrices } from '@/features/product-monitoring/api/dailyMarketPrices'
import {
  getMonitorCrawlResults,
  getMonitorSummary,
  getMonitors,
} from '@/features/product-monitoring/api/monitors'
import type { Monitor } from '@/features/product-monitoring/api/types'
import { render } from '@/tests/render'

const { cookieValue } = vi.hoisted(() => ({ cookieValue: { current: undefined as string | undefined } }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'monitor-view' && cookieValue.current ? { name, value: cookieValue.current } : undefined),
  }),
}))
vi.mock('@/components/layouts/Layout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('@/components/ui/Tabs', () => ({ default: () => null }))
vi.mock('@/features/product-monitoring/api/dailyMarketPrices', () => ({ getDailyMarketPrices: vi.fn() }))
vi.mock('@/features/product-monitoring/api/monitors', () => ({
  getMonitors: vi.fn(),
  getMonitorCrawlResults: vi.fn(),
  getMonitorSummary: vi.fn(),
}))
vi.mock('@/features/product-monitoring/components/MonitorList', () => ({
  default: ({ sections, initialView }: { sections: { crawlResults: unknown; summary: unknown }[]; initialView: string }) => (
    <div data-testid='monitors' data-view={initialView}>{sections.map((section) => `crawlResults:${JSON.stringify(section.crawlResults)};summary:${JSON.stringify(section.summary)}`)}</div>
  ),
}))

const timestamps = { createdAt: '2026-11-20T09:00:00.000+09:00', updatedAt: '2026-11-20T09:00:00.000+09:00' }
const monitor: Monitor = {
  id: 1, name: 'iPad', enabled: false, newestNotificationEnabled: false,
  requiredKeywords: [], negativeKeywords: [], minPrice: null, maxPrice: null,
  ...timestamps,
}
const summary = { lowestPrice: 30000, recentAverageTransactionPrice: 32000 }

beforeEach(() => {
  vi.resetAllMocks()
  cookieValue.current = undefined
  vi.mocked(getMonitors).mockResolvedValue({
    data: { monitors: [monitor], discordConfigured: false }, status: 200, error: null,
  })
  vi.mocked(getMonitorCrawlResults).mockResolvedValue({
    data: { crawlResults: [], page: null, perPage: null, hasMore: null }, status: 200, error: null,
  })
  vi.mocked(getMonitorSummary).mockResolvedValue({ data: summary, status: 200, error: null })
})

describe('商品モニタリング一覧ページ', () => {
  it('モニターごとに収集結果と summary を取り、日次相場は取らない', async () => {
    render(await Page())
    expect(screen.getByText(`crawlResults:[];summary:${JSON.stringify(summary)}`)).toBeInTheDocument()
    expect(getMonitorSummary).toHaveBeenCalledWith(1)
    expect(getMonitorCrawlResults).toHaveBeenCalledWith(1)
    expect(getDailyMarketPrices).not.toHaveBeenCalled()
  })

  it('収集結果と summary の取得失敗を別々に扱う', async () => {
    vi.mocked(getMonitorSummary).mockRejectedValueOnce(new Error('network'))
    render(await Page())
    expect(screen.getByText('crawlResults:[];summary:null')).toBeInTheDocument()
  })

  it('収集結果の取得に失敗しても summary を渡す', async () => {
    vi.mocked(getMonitorCrawlResults).mockResolvedValueOnce({ data: null, status: 500, error: null })
    render(await Page())
    expect(screen.getByText(`crawlResults:null;summary:${JSON.stringify(summary)}`)).toBeInTheDocument()
  })

  it.each([
    [undefined, 'cards'],
    ['numbers', 'numbers'],
    ['unknown', 'cards'],
  ])('保存した表示が %s のとき、最初から %s で描くこと', async (saved, view) => {
    cookieValue.current = saved
    render(await Page())
    expect(screen.getByTestId('monitors')).toHaveAttribute('data-view', view)
  })

  it('認証失敗のクエリではログイン失敗を表示すること', async () => {
    render(await Page({ searchParams: Promise.resolve({ auth_error: '1' }) }))
    expect(screen.getByRole('alert')).toHaveTextContent('ログインに失敗しました。もう一度お試しください。')
  })
})
