import type { ComponentProps } from 'react'

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createExcludedListing } from '@/features/product-monitoring/api/excludedListings'
import { getMonitorCrawlResults } from '@/features/product-monitoring/api/monitors'
import type { CrawlResult, GetMonitorCrawlResults, GetMonitorSummary, Monitor } from '@/features/product-monitoring/api/types'
import MonitorDetail from '@/features/product-monitoring/components/MonitorDetail'
import type { CrawlResultListQuery } from '@/features/product-monitoring/lib/crawlResultListParsers'
import { render } from '@/tests/render'

const { refresh, showNotification } = vi.hoisted(() => ({ refresh: vi.fn(), showNotification: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: showNotification } }))
vi.mock('@/features/product-monitoring/api/excludedListings', () => ({ createExcludedListing: vi.fn() }))
vi.mock('@/features/product-monitoring/api/monitors', () => ({ getMonitorCrawlResults: vi.fn() }))
vi.mock('@/features/product-monitoring/components/MonitorFormModal', () => ({
  default: ({ onClose }: { onClose: () => void }) => <button onClick={onClose}>編集を閉じる</button>,
}))
vi.mock('@/features/product-monitoring/components/DailyMarketPriceSection', () => ({
  default: ({ lowestPrice }: { lowestPrice: number | null }) => <><div>相場グラフ</div><div>グラフの最安値:{JSON.stringify(lowestPrice)}</div></>,
}))

const monitor: Monitor = {
  id: 1,
  name: 'iPad',
  enabled: false,
  newestNotificationEnabled: false,
  requiredKeywords: ['iPad'],
  negativeKeywords: ['ケース'],
  minPrice: 10000,
  maxPrice: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
}
const listing: CrawlResult = {
  id: 7, crawlSettingId: 1, platform: 'iosys', externalId: 'listing-1',
  name: 'iPad 128GB', productUrl: 'https://example.com/item', thumbnailUrl: null,
  price: 30000, buyoutPrice: null, sold: false, soldAt: null, endsAt: null, sellerId: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
  recencyAt: null,
}
const summary: GetMonitorSummary = { lowestPrice: 28000, recentAverageTransactionPrice: 30000 }
const excludedFields = { id: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }

const initialQuery: CrawlResultListQuery = { sale_status: 'all', sort: 'newest', page: 1 }

const result = (items: CrawlResult[], hasMore: boolean, page = 1) => ({
  data: { crawlResults: items, page, perPage: 24, hasMore } satisfies GetMonitorCrawlResults, status: 200 as const, error: null,
})

function renderDetail(props: Partial<ComponentProps<typeof MonitorDetail>> = {}, searchParams = '') {
  const onUrlUpdate = vi.fn()
  const detail = (patch: Partial<ComponentProps<typeof MonitorDetail>> = {}) => (
    <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate} hasMemory>
      <MonitorDetail monitor={monitor} query={initialQuery} summary={summary} crawlResults={[]} hasMore={false} dailyMarketPrices={[]}
        transactions={[]} discordConfigured={false} {...props} {...patch} />
    </NuqsTestingAdapter>
  )
  const view = render(detail())
  return {
    onUrlUpdate,
    // router.refresh() で届く、読み直した結果
    reread: (patch: Partial<ComponentProps<typeof MonitorDetail>>) => view.rerender(detail(patch)),
  }
}

const latestUrl = (onUrlUpdate: ReturnType<typeof vi.fn>) => onUrlUpdate.mock.calls.at(-1)?.[0].queryString

beforeEach(() => vi.resetAllMocks())

describe('商品モニタリング詳細', () => {
  it('通知評価が停止中でも条件と相場を表示し、編集を開ける', async () => {
    renderDetail()

    expect(screen.getByRole('heading', { name: 'iPad' })).toBeInTheDocument()
    expect(screen.getByText('最安値の通知評価：停止中')).toBeInTheDocument()
    expect(screen.getByText('新着の通知評価：停止中')).toBeInTheDocument()
    expect(screen.getByText('条件に一致する収集結果はありません。')).toBeInTheDocument()
    expect(screen.getByText('ケース')).toBeInTheDocument()
    expect(screen.getByText('相場グラフ')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '設定を編集' }))
    expect(screen.getByRole('button', { name: '編集を閉じる' })).toBeInTheDocument()
  })

  it('最安値と直近30日の平均取引価格を、抽出条件より前に表示すること', () => {
    renderDetail()

    const lowest = screen.getByText('販売中の最安値')
    expect(lowest.parentElement).toHaveTextContent('¥28,000 −7%')
    expect(screen.queryByRole('link', { name: '¥28,000' })).not.toBeInTheDocument()
    expect(screen.getByText('直近30日の平均取引価格').parentElement).toHaveTextContent('¥30,000')
    expect(
      lowest.compareDocumentPosition(screen.getByRole('heading', { name: '抽出条件' })) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByText('グラフの最安値:28000')).toBeInTheDocument()
  })

  it.each([
    { values: { lowestPrice: null, recentAverageTransactionPrice: 30000 }, lowest: '—該当する収集結果なし', average: '¥30,000' },
    { values: { lowestPrice: 28000, recentAverageTransactionPrice: null }, lowest: '¥28,000', average: '—集計データなし' },
    { values: null, lowest: '取得失敗再読み込みしてください', average: '取得失敗再読み込みしてください' },
  ])('最安値か平均が無いときと取得に失敗したときは、差を出さずに理由を示すこと（%o）', ({ values, lowest, average }) => {
    renderDetail({ summary: values })

    expect(screen.getByText('販売中の最安値').parentElement?.textContent).toBe(`販売中の最安値${lowest}`)
    expect(screen.getByText('直近30日の平均取引価格').parentElement?.textContent).toBe(`直近30日の平均取引価格${average}`)
    expect(screen.getByRole('heading', { name: '収集結果' })).toBeInTheDocument()
    expect(screen.getByText(`グラフの最安値:${values?.lowestPrice ?? null}`)).toBeInTheDocument()
  })

  it('商品と相場の取得失敗を空データと区別する', () => {
    renderDetail({ crawlResults: null, dailyMarketPrices: null, transactions: null })

    expect(screen.getByText('収集結果を取得できませんでした。再読み込みしてください。')).toBeInTheDocument()
    expect(screen.getByText('日次相場を取得できませんでした。再読み込みしてください。')).toBeInTheDocument()
    expect(screen.queryByText('条件に一致する収集結果はありません。')).not.toBeInTheDocument()
  })

  it('新着通知だけが有効でも、送信先が使えないことを示す', () => {
    renderDetail({ monitor: { ...monitor, newestNotificationEnabled: true } })

    expect(screen.getByText('新着の通知評価：有効')).toBeInTheDocument()
    expect(screen.getByText('Discord通知は利用できません。送信先を確認してください。')).toBeInTheDocument()
  })

  it('確認後に販売中の収集結果を除外し画面を更新する', async () => {
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    vi.mocked(createExcludedListing).mockResolvedValueOnce({
      data: { ...excludedFields, platform: 'iosys', externalId: 'listing-1' }, status: 200, error: null,
    })
    renderDetail({ crawlResults: [listing] })

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'iPad 128GBの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '除外' }))
    await waitFor(() => expect(createExcludedListing).toHaveBeenCalledWith({ platform: 'iosys', externalId: 'listing-1' }))
    expect(refresh).toHaveBeenCalled()
  })

  it('指定のページだけに入れ替え、販売状態と並びを変えると1ページ目に戻る', async () => {
    const first = Array.from({ length: 24 }, (_, i) => ({ ...listing, id: i + 10, name: `先頭 ${i}` }))
    const second = Array.from({ length: 24 }, (_, i) => ({ ...listing, id: i + 30, name: `2ページ目 ${i}` }))
    const soldFirst = { ...listing, id: 3, name: '売り切れの先頭', sold: true }
    const soldMore = { ...listing, id: 4, name: '売り切れの続き', sold: true }
    const pricey = { ...listing, id: 5, name: '高い順の先頭', price: 90_000, sold: true }
    vi.mocked(getMonitorCrawlResults)
      .mockResolvedValueOnce(result(second, false, 2))
      .mockResolvedValueOnce(result(first, true))
      .mockResolvedValueOnce(result(second, false, 2))
      .mockResolvedValueOnce(result([soldFirst], true))
      .mockResolvedValueOnce(result([soldMore], false, 2))
      .mockResolvedValueOnce(result([pricey], false))
    const user = userEvent.setup()
    renderDetail({ crawlResults: first, hasMore: true })

    expect(screen.getAllByText(/^先頭 /)).toHaveLength(24)
    expect(getMonitorCrawlResults).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: '次へ' }))
    await waitFor(() => expect(screen.getAllByText(/^2ページ目 /)).toHaveLength(24))
    expect(screen.queryByText(/^先頭 /)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2ページ' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('button', { name: '次へ' })).not.toBeInTheDocument()
    expect(getMonitorCrawlResults).toHaveBeenLastCalledWith(1, { saleStatus: 'all', sort: 'newest', page: 2 })

    await user.click(screen.getByRole('button', { name: '前へ' }))
    await waitFor(() => expect(screen.getAllByText(/^先頭 /)).toHaveLength(24))
    expect(screen.queryByText(/^2ページ目 /)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '2ページ' }))
    await waitFor(() => expect(screen.getAllByText(/^2ページ目 /)).toHaveLength(24))

    await user.click(screen.getByRole('radio', { name: '売り切れ' }))
    await waitFor(() => expect(screen.getByText('売り切れの先頭')).toBeInTheDocument())
    expect(screen.queryByText(/^先頭 /)).not.toBeInTheDocument()
    expect(screen.queryByText(/^2ページ目 /)).not.toBeInTheDocument()
    expect(getMonitorCrawlResults).toHaveBeenLastCalledWith(1, { saleStatus: 'sold', sort: 'newest', page: 1 })

    await user.click(screen.getByRole('button', { name: '2ページ' }))
    await waitFor(() => expect(screen.getByText('売り切れの続き')).toBeInTheDocument())
    expect(screen.queryByText('売り切れの先頭')).not.toBeInTheDocument()
    expect(getMonitorCrawlResults).toHaveBeenLastCalledWith(1, { saleStatus: 'sold', sort: 'newest', page: 2 })

    await user.selectOptions(screen.getByRole('combobox', { name: '並び順' }), 'price_desc')
    await waitFor(() => expect(screen.getByText('高い順の先頭')).toBeInTheDocument())
    expect(screen.queryByText('売り切れの先頭')).not.toBeInTheDocument()
    expect(screen.queryByText('売り切れの続き')).not.toBeInTheDocument()
    expect(getMonitorCrawlResults).toHaveBeenLastCalledWith(1, { saleStatus: 'sold', sort: 'price_desc', page: 1 })
  })

  it('除外に失敗した場合はエラーを示し画面を更新しない', async () => {
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    vi.mocked(createExcludedListing).mockResolvedValueOnce({ data: null, status: 500, error: null })
    renderDetail({ crawlResults: [listing] })

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'iPad 128GBの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '除外' }))
    await waitFor(() => expect(showNotification).toHaveBeenCalledWith({ color: 'red', message: '除外に失敗しました' }))
    expect(refresh).not.toHaveBeenCalled()
  })

  it('販売状態・並び・ページをアドレスに残し、初期値に戻すと消す', async () => {
    vi.mocked(getMonitorCrawlResults).mockImplementation(async (_id, params) => (
      result([listing], params?.page === 1, params?.page)
    ))
    const user = userEvent.setup()
    const { onUrlUpdate } = renderDetail({ crawlResults: [listing], hasMore: true })

    await user.click(screen.getByRole('radio', { name: '販売中' }))
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe('?sale_status=on_sale'))
    await user.selectOptions(screen.getByRole('combobox', { name: '並び順' }), 'price_asc')
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe('?sale_status=on_sale&sort=price_asc'))
    await user.click(screen.getByRole('button', { name: '次へ' }))
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe('?sale_status=on_sale&sort=price_asc&page=2'))

    await user.selectOptions(screen.getByRole('combobox', { name: '並び順' }), 'newest')
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe('?sale_status=on_sale'))
    await user.click(screen.getByRole('radio', { name: 'すべて' }))
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe(''))
  })

  it('アドレスの条件で開くと、その条件を選んだ状態で表示し、取得し直さない', async () => {
    renderDetail(
      { crawlResults: [listing], query: { sale_status: 'on_sale', sort: 'price_asc', page: 2 } },
      '?sale_status=on_sale&sort=price_asc&page=2',
    )
    await act(async () => {})

    expect(screen.getByRole('radio', { name: '販売中' })).toBeChecked()
    expect(screen.getByRole('combobox', { name: '並び順' })).toHaveValue('price_asc')
    expect(screen.getByRole('button', { name: '2ページ' })).toHaveAttribute('aria-current', 'page')
    expect(getMonitorCrawlResults).not.toHaveBeenCalled()
  })

  it('渡された結果の条件がアドレスと違うときは、アドレスの条件で取得し直す', async () => {
    vi.mocked(getMonitorCrawlResults).mockResolvedValueOnce(result([{ ...listing, id: 8, name: '売り切れの出品', sold: true }], false))
    renderDetail({ crawlResults: [listing] }, '?sale_status=sold')

    expect(await screen.findByText('売り切れの出品')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '売り切れ' })).toBeChecked()
    expect(getMonitorCrawlResults).toHaveBeenCalledExactlyOnceWith(1, { saleStatus: 'sold', sort: 'newest', page: 1 })
  })

  it('アドレスの条件で取得し直したページが空なら、1つ前のページへ戻る', async () => {
    vi.mocked(getMonitorCrawlResults)
      .mockResolvedValueOnce(result([], false, 3))
      .mockResolvedValueOnce(result([{ ...listing, id: 8, name: '2ページ目の出品' }], false, 2))
    const { onUrlUpdate } = renderDetail({ crawlResults: [listing] }, '?sale_status=on_sale&page=3')

    expect(await screen.findByText('2ページ目の出品')).toBeInTheDocument()
    expect(vi.mocked(getMonitorCrawlResults).mock.calls).toEqual([
      [1, { saleStatus: 'on_sale', sort: 'newest', page: 3 }],
      [1, { saleStatus: 'on_sale', sort: 'newest', page: 2 }],
    ])
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe('?sale_status=on_sale&page=2'))
  })

  it('画面を読み直しても条件とページを保ち、空のページになったら1つ前のページへ戻る', async () => {
    const query: CrawlResultListQuery = { sale_status: 'on_sale', sort: 'price_asc', page: 2 }
    vi.mocked(getMonitorCrawlResults).mockResolvedValueOnce(result([{ ...listing, id: 9, name: '1ページ目の出品' }], false))
    const { onUrlUpdate, reread } = renderDetail(
      { crawlResults: [listing, { ...listing, id: 8, name: '残る出品' }], query },
      '?sale_status=on_sale&sort=price_asc&page=2',
    )

    reread({ crawlResults: [{ ...listing, id: 8, name: '残る出品' }] })
    await act(async () => {})
    expect(screen.queryByText('iPad 128GB')).not.toBeInTheDocument()
    expect(screen.getByText('残る出品')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '販売中' })).toBeChecked()
    expect(screen.getByRole('button', { name: '2ページ' })).toHaveAttribute('aria-current', 'page')
    expect(getMonitorCrawlResults).not.toHaveBeenCalled()

    reread({ crawlResults: [] })
    expect(await screen.findByText('1ページ目の出品')).toBeInTheDocument()
    expect(getMonitorCrawlResults).toHaveBeenCalledExactlyOnceWith(1, { saleStatus: 'on_sale', sort: 'price_asc', page: 1 })
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe('?sale_status=on_sale&sort=price_asc'))
  })

  it('アドレスのページと、その1つ前のページが空なら、1ページ目へ戻る', async () => {
    vi.mocked(getMonitorCrawlResults)
      .mockResolvedValueOnce(result([], false, 9))
      .mockResolvedValueOnce(result([listing], true))
    const { onUrlUpdate } = renderDetail(
      { query: { sale_status: 'sold', sort: 'newest', page: 10 } },
      '?sale_status=sold&page=10',
    )

    expect(await screen.findByText('iPad 128GB')).toBeInTheDocument()
    expect(vi.mocked(getMonitorCrawlResults).mock.calls).toEqual([
      [1, { saleStatus: 'sold', sort: 'newest', page: 9 }],
      [1, { saleStatus: 'sold', sort: 'newest', page: 1 }],
    ])
    expect(screen.getByRole('button', { name: '1ページ' })).toHaveAttribute('aria-current', 'page')
    await waitFor(() => expect(latestUrl(onUrlUpdate)).toBe('?sale_status=sold'))
  })

  it('切り替え中は一覧を薄くし、失敗したら表示とアドレスを変えずに知らせる', async () => {
    let fail = () => {}
    vi.mocked(getMonitorCrawlResults).mockReturnValueOnce(new Promise((_resolve, reject) => {
      fail = () => reject(new Error('network'))
    }))
    const user = userEvent.setup()
    const { onUrlUpdate } = renderDetail({ crawlResults: [listing] })
    const list = screen.getByText('iPad 128GB').closest('ul')
    expect(list).not.toHaveStyle({ opacity: 0.5 })

    await user.click(screen.getByRole('radio', { name: '売り切れ' }))
    expect(list).toHaveAttribute('aria-busy', 'true')
    expect(list).toHaveStyle({ opacity: 0.5 })

    await act(async () => fail())
    expect(screen.getByRole('alert')).toHaveTextContent('収集結果を取得できませんでした。もう一度試してください。')
    expect(list).toHaveAttribute('aria-busy', 'false')
    expect(list).not.toHaveStyle({ opacity: 0.5 })
    expect(screen.getByText('iPad 128GB')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'すべて' })).toBeChecked()
    expect(onUrlUpdate).not.toHaveBeenCalled()
  })
})
