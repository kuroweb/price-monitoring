import { describe, expect, it, vi } from 'vitest'

import Page from '@/app/page'
import { getTodayOverview } from '@/features/product-monitoring/api/actions'

vi.mock('@/components/layouts/Layout', () => ({ default: () => null }))
vi.mock('@/features/product-monitoring/api/actions', () => ({ getTodayOverview: vi.fn() }))

describe('トップページ', () => {
  it('今日の値下がりと新着を取得すること', async () => {
    vi.mocked(getTodayOverview).mockResolvedValue({
      data: { since: '2026-12-03T00:00:00.000+09:00', priceDrops: [], newArrivals: [] },
      status: 200,
      error: null,
    })

    await Page()

    expect(getTodayOverview).toHaveBeenCalled()
  })

  it('取得に失敗したらエラーにすること', async () => {
    vi.mocked(getTodayOverview).mockResolvedValue({ data: null, status: 500, error: null })

    await expect(Page()).rejects.toThrow('今日の値下がりと新着を取得できませんでした')
  })
})
