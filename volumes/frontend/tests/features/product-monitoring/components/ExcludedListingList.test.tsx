import { notifications } from '@mantine/notifications'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { destroyExcludedListing } from '@/features/product-monitoring/api/excludedListings'
import type { DisplayedExcludedListing } from '@/features/product-monitoring/api/types'
import ExcludedListingList from '@/features/product-monitoring/components/ExcludedListingList'
import { render } from '@/tests/render'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/excludedListings', () => ({ destroyExcludedListing: vi.fn() }))

const listing: DisplayedExcludedListing = {
  id: 1,
  platform: 'mercari',
  externalId: 'm1',
  name: 'iPhone 15',
  productUrl: 'https://jp.mercari.com/item/m1',
  thumbnailUrl: null,
  createdAt: '2026-12-01T09:00:00.000+09:00',
  updatedAt: '2026-12-01T09:00:00.000+09:00',
}
// 収集結果が残っていない出品は、名前・商品ページ・画像が分からない
const gone: DisplayedExcludedListing = { ...listing, id: 2, externalId: 'm2', name: null, productUrl: null }

beforeEach(() => vi.clearAllMocks())

describe('除外した出品', () => {
  it('除外した出品が無ければその旨を出す', () => {
    render(<ExcludedListingList excludedListings={[]} />)
    expect(screen.getByText('除外した出品はまだありません。')).toBeInTheDocument()
  })

  it('商品ページへのリンクとサイトを並べ、収集結果が残っていない出品は出品IDで示す', () => {
    render(<ExcludedListingList excludedListings={[listing, gone]} />)
    expect(screen.getByRole('link', { name: 'iPhone 15' })).toHaveAttribute('href', listing.productUrl)
    expect(screen.getAllByText('メルカリ')).toHaveLength(2)
    expect(screen.getByText('m2')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'm2' })).not.toBeInTheDocument()
  })

  it('確認してから除外を取り消して画面を読み直し、失敗は知らせる', async () => {
    vi.mocked(destroyExcludedListing)
      .mockResolvedValueOnce({ data: {}, error: null, status: 200 })
      .mockResolvedValueOnce({ data: null, error: null, status: 500 })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
    const user = userEvent.setup()
    render(<ExcludedListingList excludedListings={[listing, gone]} />)

    const restore = screen.getByRole('button', { name: 'iPhone 15の除外を取り消す' })
    await user.click(restore)
    expect(confirm).toHaveBeenCalledWith('「iPhone 15」の除外を取り消しますか？')
    expect(destroyExcludedListing).not.toHaveBeenCalled()
    await user.click(restore)
    expect(destroyExcludedListing).toHaveBeenCalledWith(1)
    expect(notifications.show).toHaveBeenCalledWith({ color: 'green', message: '除外を取り消しました' })
    expect(refresh).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'm2の除外を取り消す' }))
    expect(destroyExcludedListing).toHaveBeenLastCalledWith(2)
    expect(notifications.show).toHaveBeenCalledWith({ color: 'red', message: '除外の取り消しに失敗しました' })
    expect(refresh).toHaveBeenCalledTimes(1)
    confirm.mockRestore()
  })
})
