import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { WatchResult } from '@/features/backmarket-monitoring/api/types'
import WatchResultsTable from '@/features/backmarket-monitoring/components/WatchResultsTable'
import { render } from '@/tests/render'

const result: WatchResult = {
  listingId: 1,
  name: 'Mac mini (M2 series, 2023)',
  description: 'Apple M2 8-コア - 10-コア GPU • 256 GB • RAM 8GB',
  grade: '良好',
  price: 64800,
  stock: 3,
  productUrl: 'https://www.backmarket.co.jp/ja-jp/p/mac-mini/1',
  crawledAt: '2026-12-01T03:00:00Z',
}

describe('WatchResultsTable', () => {
  it('スマホ幅向けのカードに商品名・構成・グレード・価格・在庫・取得日時を出すこと', () => {
    render(<WatchResultsTable watchResults={[result]} />)
    const card = within(screen.getByRole('listitem', { hidden: true }))

    expect(card.getByRole('link', { name: result.name, hidden: true })).toHaveAttribute('href', result.productUrl)
    expect(card.getByText(result.description!)).toBeInTheDocument()
    expect(card.getByText('¥64,800')).toBeInTheDocument()
    expect(card.getByText('良好')).toBeInTheDocument()
    expect(card.getByText('在庫 3')).toBeInTheDocument()
    expect(card.getByText('2026/12/1 12:00')).toBeInTheDocument()
  })

  it('PC幅向けの表に同じ収集結果を1行で出すこと', () => {
    render(<WatchResultsTable watchResults={[result]} />)
    const row = within(screen.getAllByRole('row')[1])

    expect(row.getByRole('link', { name: result.name })).toBeInTheDocument()
    expect(row.getByText('¥64,800')).toBeInTheDocument()
    expect(row.getByText('2026/12/1 12:00')).toBeInTheDocument()
    expect(screen.getByRole('list', { hidden: true })).not.toBeVisible()
  })

  it('構成とグレードが無い場合は — を出すこと', () => {
    render(<WatchResultsTable watchResults={[{ ...result, description: null, grade: null }]} />)
    const card = within(screen.getByRole('listitem', { hidden: true }))

    expect(card.getAllByText('—')).toHaveLength(2)
  })
})
