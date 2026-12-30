import { notifications } from '@mantine/notifications'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { destroyCrawlResult } from '@/features/product-monitoring/api/crawlResults'
import { syncCrawlSetting } from '@/features/product-monitoring/api/crawlSettings'
import { createExcludedListing } from '@/features/product-monitoring/api/excludedListings'
import { createExcludedSeller } from '@/features/product-monitoring/api/excludedSellers'
import type {
  CrawlResult,
  CrawlSetting,
  ExcludedListing,
} from '@/features/product-monitoring/api/types'
import CrawlSettingDetail from '@/features/product-monitoring/components/CrawlSettingDetail'
import CrawlSettingSection from '@/features/product-monitoring/components/CrawlSettingSection'
import { render } from '@/tests/render'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/crawlResults', () => ({ destroyCrawlResult: vi.fn() }))
vi.mock('@/features/product-monitoring/api/crawlSettings', () => ({
  createCrawlSetting: vi.fn(),
  updateCrawlSetting: vi.fn(),
  destroyCrawlSetting: vi.fn(),
  syncCrawlSetting: vi.fn(),
}))
vi.mock('@/features/product-monitoring/api/excludedListings', () => ({ createExcludedListing: vi.fn() }))
vi.mock('@/features/product-monitoring/api/excludedSellers', () => ({ createExcludedSeller: vi.fn() }))

const setting: CrawlSetting = {
  id: 1,
  name: 'phone',
  enabled: true,
  crawlIntervalMinutes: 10,
  searchKeyword: null,
  platforms: [],
  searchUrls: ['https://jp.mercari.com/search?searchKeyword=phone'],
  requiredKeywords: [],
  negativeKeywords: [],
  minPrice: null,
  maxPrice: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
  crawlEnqueuedAt: null,
  crawlStatuses: [],
}
const result: CrawlResult = {
  id: 10,
  crawlSettingId: 1,
  platform: 'iosys',
  externalId: 'item-1',
  name: 'Phone blue',
  productUrl: 'https://iosys.co.jp/items/item-1',
  thumbnailUrl: null,
  price: 1200,
  buyoutPrice: null,
  sold: true,
  soldAt: null,
  endsAt: null,
  sellerId: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
  recencyAt: null,
}
const excludedListing: ExcludedListing = {
  id: 1,
  platform: 'iosys',
  externalId: 'item-1',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('収集結果', () => {
  it('収集設定の詳細は24件ずつ表示し、販売状態と並びを変えると先頭に戻ること', async () => {
    const user = userEvent.setup()
    const listings = Array.from({ length: 50 }, (_, i) => ({
      ...result, id: i + 1, name: `出品 ${i + 1}`, price: 50 - i, sold: i % 2 === 0,
    }))
    render(<CrawlSettingDetail crawlSetting={setting} crawlResults={listings} />)

    const pages = within(screen.getByRole('navigation', { name: '収集結果のページ' }))
    expect(screen.getAllByRole('article')).toHaveLength(24)
    await user.click(pages.getByRole('button', { name: '2ページ' }))
    expect(screen.getAllByRole('article')).toHaveLength(24)
    expect(screen.getByText('出品 25')).toBeInTheDocument()
    expect(screen.queryByText('出品 1')).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /^売り切れ/ }))
    expect(screen.getAllByRole('article')).toHaveLength(24)
    expect(screen.getByText('出品 1')).toBeInTheDocument()
    expect(screen.queryByText('出品 2')).not.toBeInTheDocument()
    await user.click(pages.getByRole('button', { name: '次へ' }))
    expect(screen.getByRole('article')).toHaveTextContent('出品 49')
    expect(pages.queryByRole('button', { name: '次へ' })).not.toBeInTheDocument()

    await user.selectOptions(screen.getByRole('combobox', { name: '並び順' }), 'price_asc')
    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(24)
    expect(cards[0]).toHaveTextContent('出品 49')
    expect(pages.getByRole('button', { name: '1ページ' })).toHaveAttribute('aria-current', 'page')
  })

  it('収集設定の詳細の価格順は、同じ価格を id の降順に並べること', async () => {
    const user = userEvent.setup()
    const listings = [
      { ...result, id: 1, name: '出品 1', price: 100 },
      { ...result, id: 3, name: '出品 3', price: 200 },
      { ...result, id: 2, name: '出品 2', price: 100 },
    ]
    render(<CrawlSettingDetail crawlSetting={setting} crawlResults={listings} />)

    const names = () => screen.getAllByRole('article').map((card) => within(card).getByText(/^出品 \d$/).textContent)
    await user.selectOptions(screen.getByRole('combobox', { name: '並び順' }), 'price_asc')
    expect(names()).toEqual(['出品 2', '出品 1', '出品 3'])
    await user.selectOptions(screen.getByRole('combobox', { name: '並び順' }), 'price_desc')
    expect(names()).toEqual(['出品 3', '出品 2', '出品 1'])
  })

  it('収集設定の詳細の販売中は、販売状態が不明な収集結果を含めず、すべてには残すこと', async () => {
    const user = userEvent.setup()
    const listings = [
      { ...result, id: 1, name: '状態不明の出品', price: 100, sold: null },
      { ...result, id: 2, name: '在庫ありの出品', price: 200, sold: false },
    ]
    render(<CrawlSettingDetail crawlSetting={setting} crawlResults={listings} />)

    const onSale = screen.getByRole('radio', { name: /^販売中/ })
    expect(onSale).toHaveAccessibleName('販売中 1')
    await user.click(onSale)
    expect(screen.getAllByRole('article')).toHaveLength(1)
    expect(screen.getByText('在庫ありの出品')).toBeInTheDocument()
    expect(screen.queryByText('状態不明の出品')).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /^すべて/ }))
    expect(screen.getByText('状態不明の出品')).toBeInTheDocument()
    expect(screen.getByText('在庫ありの出品')).toBeInTheDocument()
  })

  it('確認後に結果を削除し、失敗時は画面を更新しないこと', async () => {
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
    vi.mocked(destroyCrawlResult)
      .mockResolvedValueOnce({ data: null, error: { code: 500, message: 'error', details: [] }, status: 500 })
      .mockResolvedValueOnce({ data: {}, error: null, status: 200 })
    const user = userEvent.setup()
    render(<CrawlSettingDetail crawlSetting={setting} crawlResults={[result]} />)

    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '削除' }))
    expect(destroyCrawlResult).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '削除' }))
    await waitFor(() => expect(notifications.show).toHaveBeenCalledWith({ color: 'red', message: '削除に失敗しました' }))
    expect(refresh).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '削除' }))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(destroyCrawlResult).toHaveBeenCalledWith(result.id)
  })
  it('保存済みの設定を同期し、保存済みの結果を除外すること', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(syncCrawlSetting).mockResolvedValue({
      data: {},
      error: null,
      status: 202,
    })
    vi.mocked(createExcludedListing).mockResolvedValue({
      data: excludedListing,
      error: null,
      status: 200,
    })
    const user = userEvent.setup()
    render(
      <CrawlSettingDetail crawlSetting={setting} crawlResults={[result]} />,
    )
    expect(screen.getByRole('link', { name: 'Phone blueの商品ページを開く' })).toHaveAttribute(
      'href',
      result.productUrl,
    )
    expect(screen.getByText('イオシス')).toBeInTheDocument()
    expect(screen.getByText('有効・サイト0件・検索結果URL1件・1件')).toBeInTheDocument()
    const card = screen.getByRole('article')
    expect(within(card).getByText('売り切れ')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /^販売中/ }))
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /^すべて/ }))
    await user.click(screen.getByRole('button', { name: '取得して保存' }))
    await waitFor(() => expect(syncCrawlSetting).toHaveBeenCalledWith(1))
    expect(notifications.show).toHaveBeenCalledWith({
      color: 'green',
      message: '取得を開始しました。しばらくしてから再読み込みしてください',
    })
    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '除外' }))
    await waitFor(() => expect(createExcludedListing).toHaveBeenCalledWith({ platform: 'iosys', externalId: 'item-1' }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('別の収集設定の同じ出品で除外済みなら、成功として画面を読み直すこと', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(createExcludedListing).mockResolvedValue({
      data: null, error: { code: 409, message: 'Conflict.', details: [] }, status: 409,
    })
    const user = userEvent.setup()
    render(<CrawlSettingDetail crawlSetting={setting} crawlResults={[result]} />)

    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '除外' }))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(notifications.show).toHaveBeenCalledWith({ color: 'green', message: 'この出品は除外済みです' })
    expect(notifications.show).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'red' }))
  })
})

describe('出品者の除外', () => {
  const sellerResult = { ...result, platform: 'yahoo_auction', sellerId: 'seller-1' }
  const created = {
    data: { id: 1, platform: 'yahoo_auction', sellerId: 'seller-1', createdAt: '2026-11-28T00:00:00Z', updatedAt: '2026-11-28T00:00:00Z' },
    error: null,
    status: 200,
  }

  it('出品者IDが分からない収集結果には項目を出さないこと', async () => {
    const user = userEvent.setup()
    render(
      <CrawlSettingDetail
        crawlSetting={setting}
        crawlResults={[sellerResult, { ...result, id: 11, name: '出品者不明' }]}
      />,
    )
    const [identified, unknown] = screen.getAllByRole('article')
    await user.click(within(identified).getByRole('button', { name: 'Phone blueの操作' }))
    expect(within(identified).getByRole('menuitem', { name: '出品者を除外' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(within(unknown).getByRole('button', { name: '出品者不明の操作' }))
    expect(within(unknown).queryByRole('menuitem', { name: '出品者を除外' })).not.toBeInTheDocument()
    expect(within(unknown).getByRole('menuitem', { name: '除外' })).toBeInTheDocument()
  })

  it('確認後にサイトと出品者IDを登録して画面を更新し、登録済みも成功として扱うこと', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
    vi.mocked(createExcludedSeller)
      .mockResolvedValueOnce(created)
      .mockResolvedValueOnce({ data: null, error: { code: 409, message: 'Conflict.', details: [] }, status: 409 })
    const user = userEvent.setup()
    render(<CrawlSettingDetail crawlSetting={setting} crawlResults={[sellerResult]} />)

    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '出品者を除外' }))
    expect(confirm).toHaveBeenCalledWith('ヤフオクの出品者「seller-1」の出品をすべて除外しますか？')
    expect(createExcludedSeller).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '出品者を除外' }))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(createExcludedSeller).toHaveBeenCalledWith({ platform: 'yahoo_auction', sellerId: 'seller-1' })
    expect(notifications.show).toHaveBeenCalledWith({ color: 'green', message: '出品者を除外しました' })

    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '出品者を除外' }))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2))
    expect(notifications.show).toHaveBeenLastCalledWith({ color: 'green', message: 'この出品者は除外済みです' })
    expect(notifications.show).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'red' }))
    confirm.mockRestore()
  })

  it('登録に失敗したときは理由を出し、画面を更新しないこと', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(createExcludedSeller).mockResolvedValue({
      data: null, error: { code: 400, message: 'サイトの指定が不正です', details: [] }, status: 400,
    })
    const user = userEvent.setup()
    render(<CrawlSettingDetail crawlSetting={setting} crawlResults={[sellerResult]} />)

    await user.click(screen.getByRole('button', { name: 'Phone blueの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '出品者を除外' }))
    await waitFor(() => expect(notifications.show).toHaveBeenCalledWith({ color: 'red', message: 'サイトの指定が不正です' }))
    expect(refresh).not.toHaveBeenCalled()
  })
})

describe('収集結果の一覧', () => {
  it('最新の収集結果だけを表示し、収集結果を除外して詳細ページへリンクすること', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(createExcludedListing).mockResolvedValue({
      data: excludedListing,
      error: null,
      status: 200,
    })
    const user = userEvent.setup()
    const results = Array.from({ length: 10 }, (_, i) => ({
      ...result,
      id: i + 1,
      externalId: `item-${i + 1}`,
      name: `Phone ${i + 1}`,
    }))
    render(
      <CrawlSettingSection
        crawlSetting={setting}
        crawlResults={results.slice(0, 8)}
      />,
    )
    expect(screen.getAllByRole('article')).toHaveLength(8)
    expect(screen.getAllByRole('button', { name: /の操作$/ })).toHaveLength(9)
    expect(screen.getByRole('link', { name: 'phone' })).toHaveAttribute(
      'href',
      '/product-monitoring/crawl-settings/1',
    )
    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '編集' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('収集設定を更新')
    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('phone')
    await user.click(screen.getByRole('button', { name: '閉じる' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Phone 1の操作' }))
    await user.click(screen.getByRole('menuitem', { name: '除外' }))
    await waitFor(() => expect(createExcludedListing).toHaveBeenCalledWith({ platform: 'iosys', externalId: 'item-1' }))
    expect(refresh).toHaveBeenCalled()
  })
})

it('詳細に無効状態とサイト数、追加 URL 数、結果件数を表示すること', () => {
  render(
    <CrawlSettingDetail
      crawlSetting={{ ...setting, enabled: false }}
      crawlResults={[]}
    />,
  )
  expect(screen.getByText('無効・サイト0件・検索結果URL1件・0件')).toBeInTheDocument()
})

it('取得が止まったサイトがある収集設定は、一覧で目立たせること', () => {
  const crawlStatuses = [
    {
      platform: 'mercari',
      lastSucceededAt: null,
      lastFailedAt: '2026-12-03T11:50:00.000+09:00',
      failing: true,
      stalled: true,
    },
  ]
  const { rerender } = render(<CrawlSettingSection crawlSetting={setting} crawlResults={[]} />)
  expect(screen.queryByText('取得が止まっています')).not.toBeInTheDocument()

  rerender(<CrawlSettingSection crawlSetting={{ ...setting, crawlStatuses }} crawlResults={[]} />)
  const badge = screen.getByText('取得が止まっています').closest('.mantine-Badge-root') as HTMLElement
  expect(badge.style.getPropertyValue('--badge-bg')).toBe('var(--mantine-color-red-filled)')
  expect(screen.getByRole('list', { name: '取得の状況' })).toHaveTextContent('最後の失敗 12/3 11:50')
})
