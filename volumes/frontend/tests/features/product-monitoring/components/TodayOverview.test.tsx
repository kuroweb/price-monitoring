import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { CrawlResult, GetTodayOverview } from '@/features/product-monitoring/api/types'
import TodayOverview from '@/features/product-monitoring/components/TodayOverview'

const listing = (id: number, price: number): CrawlResult => ({
  id,
  crawlSettingId: 1,
  platform: 'iosys',
  externalId: String(id),
  name: `phone ${id}`,
  productUrl: `https://iosys.co.jp/item/${id}`,
  thumbnailUrl: null,
  price,
  buyoutPrice: null,
  sold: false,
  soldAt: null,
  endsAt: null,
  sellerId: null,
  createdAt: '2026-12-03T09:00:00.000+09:00',
  updatedAt: '2026-12-03T09:00:00.000+09:00',
  recencyAt: '2026-12-03T09:00:00.000+09:00',
})

const empty: GetTodayOverview = { since: '2026-12-03T00:00:00.000+09:00', priceDrops: [], newArrivals: [] }

describe('TodayOverview', () => {
  it('値下がりを、今日最後の値下がりの前後・時刻・回数と今の最安値の収集結果で出し、モニターの詳細へリンクすること', () => {
    render(
      <TodayOverview
        overview={{
          ...empty,
          priceDrops: [{
            monitor: { id: 3, name: 'iPhone' },
            previousPrice: 120000,
            price: 110000,
            droppedAt: '2026-12-03T05:30:00.000Z',
            dropCount: 2,
            crawlResults: [listing(1, 110000)],
          }],
        }}
      />,
    )

    const section = within(screen.getByRole('region', { name: '今日の値下がり' })).getByRole('region', { name: 'iPhone' })
    expect(within(section).getByRole('link', { name: 'iPhone' })).toHaveAttribute('href', '/product-monitoring/monitors/3')
    expect(section).toHaveTextContent('14:30 に値下がり（今日2回）')
    expect(section).toHaveTextContent('¥120,000→¥110,000−¥10,000')
    expect(within(section).getByRole('list', { name: 'iPhoneの今の最安値の収集結果' })).toHaveTextContent('phone 1')
    expect(screen.getByRole('region', { name: '今日の新着' })).toHaveTextContent('今日の新着はまだありません。')
  })

  it('今の最安値の収集結果が無い値下がりは、その旨を出すこと', () => {
    render(
      <TodayOverview
        overview={{
          ...empty,
          priceDrops: [{
            monitor: { id: 3, name: 'iPhone' },
            previousPrice: 120000,
            price: 110000,
            droppedAt: '2026-12-03T05:30:00.000Z',
            dropCount: 1,
            crawlResults: [],
          }],
        }}
      />,
    )

    const section = screen.getByRole('region', { name: 'iPhone' })
    expect(section).toHaveTextContent('14:30 に値下がり')
    expect(section).not.toHaveTextContent('今日1回')
    expect(section).toHaveTextContent('今の最安値の収集結果はありません。')
  })

  it('新着を件数と収集結果で出し、表示しきれない分はモニターの詳細へ案内すること', () => {
    render(
      <TodayOverview
        overview={{
          ...empty,
          newArrivals: [{ monitor: { id: 5, name: 'iPad' }, count: 10, crawlResults: [listing(2, 50000)] }],
        }}
      />,
    )

    const section = within(screen.getByRole('region', { name: '今日の新着' })).getByRole('region', { name: 'iPad' })
    expect(section).toHaveTextContent('新着 10件')
    expect(within(section).getByRole('list', { name: 'iPadの今日の新着' })).toHaveTextContent('phone 2')
    expect(section).toHaveTextContent('ほか9件はモニターの詳細で見られます。')
    expect(within(section).getByRole('link', { name: 'モニターの詳細' })).toHaveAttribute('href', '/product-monitoring/monitors/5')
    expect(screen.getByRole('region', { name: '今日の値下がり' })).toHaveTextContent('今日の値下がりはまだありません。')
  })

  it('どちらも無いときは、それぞれ0件の表示を出すこと', () => {
    render(<TodayOverview overview={empty} />)

    expect(screen.getByRole('region', { name: '今日の値下がり' })).toHaveTextContent('今日の値下がりはまだありません。')
    expect(screen.getByRole('region', { name: '今日の新着' })).toHaveTextContent('今日の新着はまだありません。')
  })
})
