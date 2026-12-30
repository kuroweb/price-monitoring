import { notifications } from '@mantine/notifications'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createExcludedListing } from '@/features/product-monitoring/api/excludedListings'
import { createMonitor, destroyMonitor, updateMonitor } from '@/features/product-monitoring/api/monitors'
import type {
  CrawlResult,
  GetMonitorSummary,
  Monitor,
} from '@/features/product-monitoring/api/types'
import MonitorList from '@/features/product-monitoring/components/MonitorList'
import { render } from '@/tests/render'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/excludedListings', () => ({ createExcludedListing: vi.fn() }))
vi.mock('@/features/product-monitoring/api/monitors', () => ({
  createMonitor: vi.fn(),
  updateMonitor: vi.fn(),
  destroyMonitor: vi.fn(),
}))

const monitor: Monitor = {
  id: 1,
  name: 'phone',
  enabled: true,
  newestNotificationEnabled: false,
  requiredKeywords: ['phone'],
  negativeKeywords: ['case'],
  minPrice: null,
  maxPrice: 1000,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
}
const summary: GetMonitorSummary = { lowestPrice: 700, recentAverageTransactionPrice: 900 }
const result: CrawlResult = {
  id: 1,
  crawlSettingId: 1,
  platform: 'iosys',
  externalId: '1',
  name: 'phone listing',
  productUrl: 'https://iosys.co.jp/item/1',
  thumbnailUrl: null,
  price: 800,
  buyoutPrice: null,
  sold: false,
  soldAt: null,
  endsAt: null,
  sellerId: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
  recencyAt: null,
}
const excludedFields = { id: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }

beforeEach(() => {
  vi.clearAllMocks()
  document.cookie = 'monitor-view=; max-age=0; path=/'
})

describe('商品モニタリング', () => {
  it('設定した条件と通知の指定を登録する', async () => {
    vi.mocked(createMonitor).mockResolvedValue({
      data: monitor,
      error: null,
      status: 200,
    })
    const user = userEvent.setup()
    render(<MonitorList initialView='cards' sections={[]} />)
    await user.click(screen.getByRole('button', { name: 'モニターを追加' }))
    await user.type(screen.getByRole('textbox', { name: '名前' }), 'phone')
    await user.type(screen.getByRole('textbox', { name: /必須語/ }), 'phone')
    await user.type(screen.getByRole('textbox', { name: /除外語/ }), 'case')
    await user.type(screen.getByRole('textbox', { name: '最高価格（円）' }), '1000')
    await user.click(screen.getByRole('checkbox', { name: '新着を通知する' }))
    await user.click(screen.getByRole('button', { name: '登録' }))
    await waitFor(() =>
      expect(createMonitor).toHaveBeenCalledWith({
        name: 'phone',
        enabled: true,
        newestNotificationEnabled: true,
        requiredKeywords: ['phone'],
        negativeKeywords: ['case'],
        minPrice: null,
        maxPrice: 1000,
      }),
    )
    expect(refresh).toHaveBeenCalled()
    await waitFor(() => expect(notifications.show).toHaveBeenCalledWith({
      color: 'green', message: 'モニターを追加しました',
    }))
  })

  it('最安値と直近30日の平均取引価格を summary から表示し、確認後に設定を削除する', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(destroyMonitor).mockResolvedValue({
      data: null,
      error: null,
      status: 200,
    })
    const user = userEvent.setup()
    render(
      <MonitorList
        initialView='cards'
        sections={[{ monitor, crawlResults: [result], summary }]}
      />,
    )
    expect(screen.getByText('¥700')).toBeInTheDocument()
    expect(screen.getByText('¥900')).toBeInTheDocument()
    const menuButton = screen.getByRole('button', { name: 'phoneの操作' })
    await user.click(menuButton)
    await user.click(within(menuButton.parentElement!).getByRole('menuitem', { name: '削除' }))
    await waitFor(() => expect(destroyMonitor).toHaveBeenCalledWith(1))
  })

  it('summary の取得失敗と該当なしを区別する', () => {
    const { rerender } = render(
      <MonitorList initialView='cards' sections={[{ monitor, crawlResults: [result], summary: null }]} />,
    )
    expect(screen.getAllByText('取得失敗')).toHaveLength(2)
    expect(screen.getByRole('list', { name: '収集結果を新着順に表示' })).toBeInTheDocument()
    rerender(
      <MonitorList
        initialView='cards'
        sections={[{ monitor, crawlResults: [], summary: { lowestPrice: null, recentAverageTransactionPrice: null } }]}
      />,
    )
    expect(screen.getByText('該当する収集結果なし')).toBeInTheDocument()
    expect(screen.getByText('集計データなし')).toBeInTheDocument()
  })

  it.each([
    { lowest: 860, average: 1000, diff: '−14%' },
    { lowest: 1050, average: 1000, diff: '+5%' },
    { lowest: 999, average: 1000, diff: '0%' },
  ])('最安値 $lowest と平均 $average の差を $diff と表示すること', ({ lowest, average, diff }) => {
    render(
      <MonitorList
        initialView='cards'
        sections={[{ monitor, crawlResults: [], summary: { lowestPrice: lowest, recentAverageTransactionPrice: average } }]}
      />,
    )
    expect(screen.getByText(diff)).toBeInTheDocument()
  })

  it.each([
    { lowestPrice: null, recentAverageTransactionPrice: 900 },
    { lowestPrice: 700, recentAverageTransactionPrice: null },
  ])('最安値か平均が無いときは差を表示しないこと（%o）', (values) => {
    render(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: [], summary: values }]} />)
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
  })

  it('収集結果の取得失敗を示し、最安値と平均取引価格は表示する', () => {
    render(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: null, summary }]} />)
    expect(screen.getByRole('alert')).toHaveTextContent('収集結果を取得できませんでした。再読み込みしてください。')
    expect(screen.getByText('¥700')).toBeInTheDocument()
    expect(screen.getByText('¥900')).toBeInTheDocument()
  })

  it('売り切れを含む収集結果を新着順のプレビューで表示し、詳細へ移動できる', () => {
    const second = { ...result, id: 2, name: 'phone second', price: 900, sold: true }
    render(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: [second, result], summary }]} />)
    const items = within(screen.getByRole('list', { name: '収集結果を新着順に表示' })).getAllByRole('listitem').filter((item) => item.querySelector('a'))
    expect(items[0]).toHaveTextContent('phone second')
    expect(items[1]).toHaveTextContent('phone listing')
    expect(screen.getByRole('link', { name: 'phone' })).toHaveAttribute('href', '/product-monitoring/monitors/1')
  })

  it('商品画像の操作メニューから除外できる', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(createExcludedListing).mockResolvedValue({
      data: { ...excludedFields, platform: 'iosys', externalId: '1' }, error: null, status: 200,
    })
    const user = userEvent.setup()
    render(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: [result], summary }]} />)
    await user.click(screen.getByRole('button', { name: 'phone listingの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '除外' }))
    await waitFor(() => expect(createExcludedListing).toHaveBeenCalledWith({ platform: 'iosys', externalId: '1' }))
    expect(refresh).toHaveBeenCalled()
  })

  it('編集と複製で新着通知の指定を引き継ぐ', async () => {
    const newest = {
      ...monitor,
      newestNotificationEnabled: true,
      requiredKeywords: ['phone blue', 'A,B'],
      negativeKeywords: ['broken case', '箱、説明書'],
    }
    vi.mocked(updateMonitor).mockResolvedValue({ data: newest, error: null, status: 200 })
    vi.mocked(createMonitor).mockResolvedValue({ data: newest, error: null, status: 200 })
    const user = userEvent.setup()
    render(<MonitorList initialView='cards' sections={[{ monitor: newest, crawlResults: [], summary }]} />)

    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '編集' }))
    expect(screen.getByRole('checkbox', { name: '新着を通知する' })).toBeChecked()
    expect(screen.getByRole('textbox', { name: '必須語' })).toHaveValue('"phone blue" A,B')
    expect(screen.getByRole('textbox', { name: '除外語' })).toHaveValue('"broken case" 箱、説明書')
    await user.click(screen.getByRole('button', { name: '更新' }))
    await waitFor(() => expect(updateMonitor).toHaveBeenCalledWith(1, expect.objectContaining({
      newestNotificationEnabled: true,
      requiredKeywords: newest.requiredKeywords,
      negativeKeywords: newest.negativeKeywords,
    })))

    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '複製' }))
    expect(screen.getByRole('checkbox', { name: '新着を通知する' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: '登録' }))
    await waitFor(() => expect(createMonitor).toHaveBeenCalledWith(expect.objectContaining({ newestNotificationEnabled: true })))
  })

   it('既存の条件を引き継いで新しい設定を複製する', async () => {
    vi.mocked(createMonitor).mockResolvedValue({ data: monitor, error: null, status: 200 })
    const user = userEvent.setup()
    render(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: [], summary }]} />)
    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '複製' }))
    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('phone（コピー）')
    expect(screen.getByRole('textbox', { name: /必須語/ })).toHaveValue('phone')
    await user.click(screen.getByRole('button', { name: '登録' }))
    await waitFor(() => expect(createMonitor).toHaveBeenCalledWith(expect.objectContaining({
      name: 'phone（コピー）', requiredKeywords: ['phone'], negativeKeywords: ['case'], maxPrice: 1000,
    })))
  })

  it.each(['カードあり', '数字だけ'])('%s で、最安値の数字だけが販売中・価格の安い順の詳細へのリンクになること', async (view) => {
    const user = userEvent.setup()
    const { rerender } = render(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: [], summary }]} />)
    await user.click(screen.getByRole('radio', { name: view }))
    expect(screen.getByRole('link', { name: '¥700' })).toHaveAttribute(
      'href', '/product-monitoring/monitors/1?sale_status=on_sale&sort=price_asc',
    )
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['phone', '¥700'])

    for (const empty of [null, { lowestPrice: null, recentAverageTransactionPrice: 900 }]) {
      rerender(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: [], summary: empty }]} />)
      expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['phone'])
    }
  })

  describe('表示形式', () => {
    const renderList = (values: { crawlResults?: CrawlResult[] | null; summary?: GetMonitorSummary | null } = {}) =>
      render(<MonitorList initialView='cards' sections={[{ monitor, crawlResults: [result], summary, ...values }]} />)
    const selectNumbers = (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole('radio', { name: '数字だけ' }))

    it('初回はカードありで、数字だけにするとカードを隠して価格と差を1行に並べること', async () => {
      const user = userEvent.setup()
      renderList()
      expect(screen.getByRole('radio', { name: 'カードあり' })).toBeChecked()
      expect(screen.getByText('phone listing')).toBeInTheDocument()

      await selectNumbers(user)

      expect(screen.queryByText('phone listing')).not.toBeInTheDocument()
      const row = screen.getByRole('row', { name: /phone/ })
      expect(within(row).getByRole('link', { name: 'phone' })).toHaveAttribute('href', '/product-monitoring/monitors/1')
      expect(within(row).getByText('¥700')).toBeInTheDocument()
      expect(within(row).getByText('−22%')).toBeInTheDocument()
      expect(within(row).getByText('¥900')).toBeInTheDocument()
    })

    it('選んだ表示を残し、次に開いたときも同じ表示にすること', async () => {
      const user = userEvent.setup()
      const { unmount } = renderList()
      await selectNumbers(user)
      unmount()

      renderList()
      expect(screen.getByRole('radio', { name: '数字だけ' })).toBeChecked()
      expect(screen.getByRole('table')).toBeInTheDocument()

      await user.click(screen.getByRole('radio', { name: 'カードあり' }))
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
      expect(document.cookie).toContain('monitor-view=cards')
    })

    it('数字だけでも、取得失敗と該当なしを区別すること', async () => {
      const user = userEvent.setup()
      const { unmount } = renderList({ summary: null })
      await selectNumbers(user)
      expect(screen.getAllByText('取得失敗')).toHaveLength(2)
      unmount()

      renderList({ summary: { lowestPrice: null, recentAverageTransactionPrice: null } })
      expect(screen.getAllByText('—')).toHaveLength(2)
      expect(screen.getByText('該当する収集結果なし')).toBeInTheDocument()
      expect(screen.getByText('集計データなし')).toBeInTheDocument()
    })

    it('数字だけでも、行のメニューから編集・複製・削除ができること', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      vi.mocked(destroyMonitor).mockResolvedValue({ data: null, error: null, status: 200 })
      const user = userEvent.setup()
      renderList()
      await selectNumbers(user)

      await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
      await user.click(screen.getByRole('menuitem', { name: '編集' }))
      expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('phone')
      await user.click(screen.getByRole('button', { name: '閉じる' }))

      await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
      await user.click(screen.getByRole('menuitem', { name: '複製' }))
      expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('phone（コピー）')
      await user.click(screen.getByRole('button', { name: '閉じる' }))

      await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
      await user.click(screen.getByRole('menuitem', { name: '削除' }))
      await waitFor(() => expect(destroyMonitor).toHaveBeenCalledWith(1))
    })
  })
})
