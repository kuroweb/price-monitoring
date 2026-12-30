import { notifications } from '@mantine/notifications'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createCrawlSetting, updateCrawlSetting } from '@/features/product-monitoring/api/crawlSettings'
import type { CrawlSetting } from '@/features/product-monitoring/api/types'
import CrawlSettingAddButton from '@/features/product-monitoring/components/CrawlSettingAddButton'
import CrawlSettingSection from '@/features/product-monitoring/components/CrawlSettingSection'
import { render } from '@/tests/render'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/crawlSettings', () => ({
  createCrawlSetting: vi.fn(),
  updateCrawlSetting: vi.fn(),
  destroyCrawlSetting: vi.fn(),
  syncCrawlSetting: vi.fn(),
}))

const mercariUrl = 'https://jp.mercari.com/search?searchKeyword=phone'
const iosysUrl = 'https://iosys.co.jp/items?q=phone'
const setting: CrawlSetting = {
  id: 1,
  name: 'phone',
  enabled: true,
  crawlIntervalMinutes: 10,
  searchKeyword: null,
  platforms: [],
  searchUrls: [mercariUrl],
  requiredKeywords: [],
  negativeKeywords: [],
  minPrice: null,
  maxPrice: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
  crawlEnqueuedAt: null,
  crawlStatuses: [],
}
beforeEach(() => {
  vi.clearAllMocks()
})

describe('収集設定', () => {
  it('検索ワードと選択したサイトを保存すること', async () => {
    vi.mocked(createCrawlSetting).mockResolvedValue({ data: setting, error: null, status: 200 })
    const user = userEvent.setup()
    render(<CrawlSettingAddButton />)
    await user.click(screen.getByRole('button', { name: '収集設定を追加' }))
    await user.type(screen.getByRole('textbox', { name: '名前' }), 'phone')
    await user.type(screen.getByRole('textbox', { name: '検索ワード' }), 'iPad Pro')
    await user.click(screen.getByRole('checkbox', { name: 'ヤフオク' }))
    await user.click(screen.getByRole('button', { name: '登録' }))
    await waitFor(() => expect(createCrawlSetting).toHaveBeenCalledWith(
      expect.objectContaining({
        searchKeyword: 'iPad Pro', platforms: ['yahoo_auction'], searchUrls: [], crawlIntervalMinutes: 60,
      }),
    ))
    await waitFor(() => expect(notifications.show).toHaveBeenCalledWith({
      color: 'green', message: '収集設定を追加しました',
    }))
  })

  it('選んだ取得間隔で収集設定を更新すること', async () => {
    vi.mocked(updateCrawlSetting).mockResolvedValue({ data: setting, error: null, status: 200 })
    const user = userEvent.setup()
    render(<CrawlSettingSection crawlSetting={{ ...setting, crawlIntervalMinutes: 60 }} crawlResults={[]} />)
    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '編集' }))
    const interval = screen.getByRole('combobox', { name: '取得間隔' })
    expect(interval).toHaveValue('60')
    await user.selectOptions(interval, '1日')
    await user.click(screen.getByRole('button', { name: '更新' }))
    expect(updateCrawlSetting).toHaveBeenCalledWith(1, expect.objectContaining({ crawlIntervalMinutes: 1440 }))
  })

  it('検索 URL と共通キーワードを一つの設定に保存し、各 URL のサイトを表示すること', async () => {
    vi.mocked(createCrawlSetting).mockResolvedValue({
      data: setting,
      error: null,
      status: 200,
    })
    const user = userEvent.setup()
    render(<CrawlSettingAddButton />)
    await user.click(screen.getByRole('button', { name: '収集設定を追加' }))
    await user.type(screen.getByRole('textbox', { name: '名前' }), 'phone')
    await user.type(screen.getByRole('textbox', { name: '検索結果URL 1' }), mercariUrl)
    await user.click(screen.getByRole('button', { name: 'URLを追加' }))
    await user.type(screen.getByRole('textbox', { name: '検索結果URL 2' }), iosysUrl)
    await user.click(screen.getByRole('button', { name: 'URLを追加' }))
    const yahooUrl = 'https://paypayfleamarket.yahoo.co.jp/search/iPad%20Pro'
    await user.type(screen.getByRole('textbox', { name: '検索結果URL 3' }), yahooUrl)
    expect(screen.getAllByText('メルカリ').length).toBeGreaterThan(0)
    expect(screen.getAllByText('イオシス').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Yahoo!フリマ').length).toBeGreaterThan(0)
    await user.type(screen.getByRole('textbox', { name: /必須語/ }), '　phone  blue ')
    await user.type(screen.getByRole('textbox', { name: /除外語/ }), 'junk　case')
    await user.click(screen.getByRole('button', { name: '登録' }))
    await waitFor(() =>
      expect(createCrawlSetting).toHaveBeenCalledWith(
        expect.objectContaining({
          searchUrls: [mercariUrl, iosysUrl, yahooUrl],
          requiredKeywords: ['phone', 'blue'],
          negativeKeywords: ['junk', 'case'],
        }),
      ),
    )
    expect(refresh).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('設定を複製して追加モーダルを開き、新しい設定として保存すること', async () => {
    vi.mocked(createCrawlSetting).mockResolvedValue({
      data: { ...setting, id: 2 },
      error: null,
      status: 200,
    })
    const user = userEvent.setup()
    const source = {
      ...setting,
      searchUrls: [mercariUrl, iosysUrl],
      requiredKeywords: ['phone blue', 'A,B'],
      negativeKeywords: ['junk', '箱、説明書'],
      minPrice: 1000,
      maxPrice: 5000,
    }
    render(<CrawlSettingSection crawlSetting={source} crawlResults={[]} />)
    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '複製' }))
    expect(screen.getByRole('heading', { name: '収集設定を追加' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('phone（コピー）')
    expect(screen.getByRole('textbox', { name: /必須語/ })).toHaveValue('"phone blue" A,B')
    await user.click(screen.getByRole('button', { name: '登録' }))
    await waitFor(() =>
      expect(createCrawlSetting).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'phone（コピー）',
          enabled: true,
          searchUrls: [mercariUrl, iosysUrl],
          requiredKeywords: source.requiredKeywords,
          negativeKeywords: source.negativeKeywords,
          minPrice: 1000,
          maxPrice: 5000,
        }),
      ),
    )
    expect(updateCrawlSetting).not.toHaveBeenCalled()
    expect(refresh).toHaveBeenCalled()
  })

  it.each([
    ['', ['phone blue', 'A,B']],
    ['　64GB', ['phone blue', 'A,B', '64GB']],
  ])('既存の収集設定の語句を保って更新する（追記: %s）', async (addition, requiredKeywords) => {
    const source = { ...setting, requiredKeywords: ['phone blue', 'A,B'], negativeKeywords: ['broken case'] }
    vi.mocked(updateCrawlSetting).mockResolvedValue({ data: source, error: null, status: 200 })
    const user = userEvent.setup()
    render(<CrawlSettingSection crawlSetting={source} crawlResults={[]} />)
    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '編集' }))
    const required = screen.getByRole('textbox', { name: /必須語/ })
    expect(required).toHaveValue('"phone blue" A,B')
    if (addition) await user.type(required, addition)
    await user.click(screen.getByRole('button', { name: '更新' }))
    expect(updateCrawlSetting).toHaveBeenCalledWith(1, expect.objectContaining({
      requiredKeywords, negativeKeywords: source.negativeKeywords,
    }))
  })

  it('価格を桁区切りで表示し、数値と空欄の null で更新すること', async () => {
    vi.mocked(updateCrawlSetting).mockResolvedValue({ data: setting, error: null, status: 200 })
    const user = userEvent.setup()
    render(<CrawlSettingSection crawlSetting={{ ...setting, minPrice: 200000 }} crawlResults={[]} />)
    await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
    await user.click(screen.getByRole('menuitem', { name: '編集' }))
    const minPrice = screen.getByRole('textbox', { name: '最低価格（円）' })
    const maxPrice = screen.getByRole('textbox', { name: '最高価格（円）' })
    expect(minPrice).toHaveValue('200,000')
    await user.clear(minPrice)
    await user.type(maxPrice, '2,200,000')
    expect(maxPrice).toHaveValue('2,200,000')
    await user.click(screen.getByRole('button', { name: '更新' }))
    expect(updateCrawlSetting).toHaveBeenCalledWith(1, expect.objectContaining({ minPrice: null, maxPrice: 2200000 }))
  })

  it('複製した名前を255文字以内に収めること', async () => {
    const user = userEvent.setup()
    render(
      <CrawlSettingSection
        crawlSetting={{ ...setting, name: 'a'.repeat(255) }}
        crawlResults={[]}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'a'.repeat(255) + 'の操作' }))
    await user.click(screen.getByRole('menuitem', { name: '複製' }))
    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue(
      `${'a'.repeat(250)}（コピー）`,
    )
  })
})

it('結果一覧から設定を削除すること', async () => {
  const { destroyCrawlSetting } = await import('@/features/product-monitoring/api/crawlSettings')
  vi.mocked(destroyCrawlSetting).mockResolvedValue({ data: {}, error: null, status: 200 })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const user = userEvent.setup()
  render(
    <CrawlSettingSection
      crawlSetting={{ ...setting, enabled: false }}
      crawlResults={[]}
    />,
  )
  await user.click(screen.getByRole('button', { name: 'phoneの操作' }))
  await user.click(screen.getByRole('menuitem', { name: '削除' }))
  await waitFor(() => expect(destroyCrawlSetting).toHaveBeenCalledWith(1))
  expect(refresh).toHaveBeenCalled()
})
