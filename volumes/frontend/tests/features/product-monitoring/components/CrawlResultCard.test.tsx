import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { CrawlResult } from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'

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
  it('「…」のメニューは Esc でフォーカスを外して閉じること', async () => {
    const user = userEvent.setup()
    render(<CrawlResultCard crawlResult={result} onExclude={vi.fn()} onExcludeSeller={vi.fn()} onDelete={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: 'Phone blueの操作' })

    await user.click(trigger)
    expect(trigger).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(trigger).not.toHaveFocus()

    await user.click(trigger)
    await user.tab()
    expect(screen.getByRole('button', { name: '除外' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(document.body)
  })

  it('メニューの削除を他の項目と同じメニュー項目として出すこと', () => {
    render(<CrawlResultCard crawlResult={result} onExclude={vi.fn()} onExcludeSeller={vi.fn()} onDelete={vi.fn()} />)

    expect(screen.getByRole('button', { name: '削除' })).not.toHaveClass('btn')
    expect(screen.getByRole('button', { name: '出品者を除外' })).not.toHaveClass('btn')
  })
})
