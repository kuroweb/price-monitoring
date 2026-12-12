import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getMonitorCrawlResults, createExcludedListing } from '@/features/product-monitoring/api/actions'
import type { CrawlResult, Monitor } from '@/features/product-monitoring/api/types'
import MonitorDetail from '@/features/product-monitoring/components/MonitorDetail'

const { refresh, toastError } = vi.hoisted(() => ({ refresh: vi.fn(), toastError: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('react-toastify', () => ({ toast: { error: toastError, success: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/actions', () => ({
  createExcludedListing: vi.fn(),
  getMonitorCrawlResults: vi.fn(),
}))
vi.mock('@/features/product-monitoring/components/MonitorFormModal', () => ({
  default: ({ onClose }: { onClose: () => void }) => <button onClick={onClose}>編集を閉じる</button>,
}))
vi.mock('@/features/product-monitoring/components/DailyMarketPriceSection', () => ({
  default: () => <div>相場グラフ</div>,
}))

const monitor: Monitor = {
  id: 1,
  name: 'iPad',
  enabled: false,
  newestNotificationEnabled: false,
  requiredKeywords: ['iPad'],
  negativeKeywords: ['ケース'],
  requiredKeywordsText: null,
  negativeKeywordsText: null,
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
const excludedFields = { id: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }

beforeEach(() => vi.clearAllMocks())

describe('商品モニタリング詳細', () => {
  it('通知評価が停止中でも条件と相場を表示し、編集を開ける', async () => {
    render(<MonitorDetail monitor={monitor} crawlResults={[]} hasMore={false} dailyMarketPrices={[]} transactions={[]} discordConfigured={false} />)

    expect(screen.getByRole('heading', { name: 'iPad' })).toBeInTheDocument()
    expect(screen.getByText('最安値の通知評価：停止中')).toBeInTheDocument()
    expect(screen.getByText('新着の通知評価：停止中')).toBeInTheDocument()
    expect(screen.getByText('条件に一致する収集結果はありません。')).toBeInTheDocument()
    expect(screen.getByText('ケース')).toBeInTheDocument()
    expect(screen.getByText('相場グラフ')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '設定を編集' }))
    expect(screen.getByRole('button', { name: '編集を閉じる' })).toBeInTheDocument()
  })

  it('条件の語句を保存した入力欄の表記で表示し、表記が無ければ読点で並べる', () => {
    render(
      <MonitorDetail monitor={{ ...monitor, negativeKeywords: ['ケース', 'ジャンク 品'], negativeKeywordsText: ' "ケース" "ジャンク 品" ' }}
        crawlResults={[]} hasMore={false} dailyMarketPrices={[]} transactions={[]} discordConfigured={false} />,
    )

    expect(screen.getByText('iPad', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('"ケース" "ジャンク 品"')).toBeInTheDocument()
  })

  it('商品と相場の取得失敗を空データと区別する', () => {
    render(<MonitorDetail monitor={monitor} crawlResults={null} hasMore={false} dailyMarketPrices={null} transactions={null} discordConfigured={false} />)

    expect(screen.getByText('収集結果を取得できませんでした。再読み込みしてください。')).toBeInTheDocument()
    expect(screen.getByText('日次相場を取得できませんでした。再読み込みしてください。')).toBeInTheDocument()
    expect(screen.queryByText('条件に一致する収集結果はありません。')).not.toBeInTheDocument()
  })

  it('新着通知だけが有効でも、送信先が使えないことを示す', () => {
    render(
      <MonitorDetail monitor={{ ...monitor, newestNotificationEnabled: true }} crawlResults={[]} hasMore={false}
        dailyMarketPrices={[]} transactions={[]} discordConfigured={false} />,
    )

    expect(screen.getByText('新着の通知評価：有効')).toBeInTheDocument()
    expect(screen.getByText('Discord通知は利用できません。送信先を確認してください。')).toBeInTheDocument()
  })

  it('確認後に販売中の収集結果を除外し画面を更新する', async () => {
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    vi.mocked(createExcludedListing).mockResolvedValueOnce({
      data: { ...excludedFields, platform: 'iosys', externalId: 'listing-1' }, status: 200, error: null,
    })
    render(<MonitorDetail monitor={monitor} crawlResults={[listing]} hasMore={false} dailyMarketPrices={[]} transactions={[]} discordConfigured={false} />)

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'iPad 128GBの操作' }))
    await user.click(screen.getByRole('button', { name: '除外' }))
    await waitFor(() => expect(createExcludedListing).toHaveBeenCalledWith({ platform: 'iosys', externalId: 'listing-1' }))
    expect(refresh).toHaveBeenCalled()
  })

  it('指定のページだけに入れ替え、販売状態と並びを変えると1ページ目に戻る', async () => {
    const result = (items: CrawlResult[], hasMore: boolean, page = 1) => ({
      data: { crawlResults: items, page, perPage: 12, hasMore }, status: 200 as const, error: null,
    })
    const first = Array.from({ length: 12 }, (_, i) => ({ ...listing, id: i + 10, name: `先頭 ${i}` }))
    const second = Array.from({ length: 12 }, (_, i) => ({ ...listing, id: i + 30, name: `2ページ目 ${i}` }))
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
    render(
      <MonitorDetail monitor={monitor} crawlResults={first} hasMore dailyMarketPrices={[]} transactions={[]}
        discordConfigured={false} />,
    )

    expect(screen.getAllByText(/^先頭 /)).toHaveLength(12)
    expect(getMonitorCrawlResults).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: '次へ' }))
    await waitFor(() => expect(screen.getAllByText(/^2ページ目 /)).toHaveLength(12))
    expect(screen.queryByText(/^先頭 /)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2ページ' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('button', { name: '次へ' })).not.toBeInTheDocument()
    expect(getMonitorCrawlResults).toHaveBeenLastCalledWith(1, { saleStatus: 'all', sort: 'newest', page: 2 })

    await user.click(screen.getByRole('button', { name: '前へ' }))
    await waitFor(() => expect(screen.getAllByText(/^先頭 /)).toHaveLength(12))
    expect(screen.queryByText(/^2ページ目 /)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '2ページ' }))
    await waitFor(() => expect(screen.getAllByText(/^2ページ目 /)).toHaveLength(12))

    await user.click(screen.getByRole('button', { name: '売り切れ' }))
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
    render(<MonitorDetail monitor={monitor} crawlResults={[listing]} hasMore={false} dailyMarketPrices={[]} transactions={[]} discordConfigured={false} />)

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'iPad 128GBの操作' }))
    await user.click(screen.getByRole('button', { name: '除外' }))
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('除外に失敗しました'))
    expect(refresh).not.toHaveBeenCalled()
  })
})
