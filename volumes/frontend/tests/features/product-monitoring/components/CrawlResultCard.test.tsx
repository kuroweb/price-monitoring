import { renderToString } from 'react-dom/server'

import { MantineProvider } from '@mantine/core'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { CrawlResult } from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'
import { render } from '@/tests/render'

const result: CrawlResult = {
  id: 10,
  crawlSettingId: 1,
  platform: 'mercari',
  externalId: 'm1',
  name: 'Phone blue',
  productUrl: 'https://jp.mercari.com/item/m1',
  thumbnailUrl: null,
  price: 1200,
  buyoutPrice: null,
  sold: false,
  soldAt: null,
  endsAt: null,
  sellerId: 'seller-1',
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
  recencyAt: null,
}

describe('CrawlResultCard', () => {
  it('「…」のメニューは Esc で閉じ、開いたボタンへフォーカスを戻すこと', async () => {
    const user = userEvent.setup()
    render(<CrawlResultCard crawlResult={result} onExclude={vi.fn()} onExcludeSeller={vi.fn()} onDelete={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: 'Phone blueの操作' })

    await user.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: '除外' })).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
  })

  it('メニューの削除を他の項目と同じメニュー項目として出すこと', async () => {
    const user = userEvent.setup()
    render(<CrawlResultCard crawlResult={result} onExclude={vi.fn()} onExcludeSeller={vi.fn()} onDelete={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))

    expect(screen.getByRole('menuitem', { name: '削除' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: '出品者を除外' })).toBeInTheDocument()
  })

  it('価格を商品名のすぐ下に詰めて置き、即決と日付をその下に並べること', () => {
    render(<CrawlResultCard crawlResult={{ ...result, buyoutPrice: 1500, endsAt: '2026-12-30T21:00:00.000+09:00' }} />)

    const name = screen.getByText('Phone blue')
    const price = name.nextElementSibling
    expect(price).toHaveTextContent('1,200')
    expect(price).not.toHaveStyle({ marginTop: 'auto' })
    expect(price?.nextElementSibling).toHaveTextContent('即決')
    expect(price?.nextElementSibling?.nextElementSibling).toHaveTextContent('12/30 21:00 終了')
  })

  it('終了の日時を、日本時間の日付と時刻で出すこと', () => {
    render(<CrawlResultCard crawlResult={{ ...result, endsAt: '2026-12-29T15:05:00.000Z' }} />)

    expect(screen.getByText('12/30 00:05 終了')).toBeInTheDocument()
  })

  describe('新着の印', () => {
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()

    it('24時間以内に見つけた販売中の出品に付けること', () => {
      render(<CrawlResultCard crawlResult={{ ...result, createdAt: hoursAgo(23) }} />)

      expect(screen.getByText('新着')).toBeInTheDocument()
    })

    it.each([
      ['見つけてから24時間を過ぎた出品', { createdAt: hoursAgo(25) }],
      ['売り切れの出品', { createdAt: hoursAgo(1), sold: true }],
      ['販売状態が不明な出品', { createdAt: hoursAgo(1), sold: null }],
    ])('%sには付けないこと', (_, attributes) => {
      render(<CrawlResultCard crawlResult={{ ...result, ...attributes }} />)

      expect(screen.queryByText('新着')).not.toBeInTheDocument()
    })

    it('サーバーの HTML には出さないこと', () => {
      const html = renderToString(
        <MantineProvider env='test'>
          <CrawlResultCard crawlResult={{ ...result, createdAt: hoursAgo(1) }} />
        </MantineProvider>,
      )

      expect(html).toContain('Phone blue')
      expect(html).not.toContain('新着')
    })
  })
})
