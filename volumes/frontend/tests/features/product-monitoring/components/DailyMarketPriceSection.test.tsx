import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { aggregateDailyMarketPrices } from '@/features/product-monitoring/api/monitors'
import type {
  Monitor,
  CrawlResult,
} from '@/features/product-monitoring/api/types'
import DailyMarketPriceSection from '@/features/product-monitoring/components/DailyMarketPriceSection'
import { render } from '@/tests/render'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/monitors', () => ({
  createMonitor: vi.fn(),
  updateMonitor: vi.fn(),
  destroyMonitor: vi.fn(),
  aggregateDailyMarketPrices: vi.fn(),
}))

const unusedFields = {
  medianTransactionPrice: null,
  lowestTransactionPrice: null,
  highestTransactionPrice: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
}

const setting: Monitor = {
  id: 1,
  enabled: true, newestNotificationEnabled: false,
  name: 'phone',
  requiredKeywords: ['phone'],
  negativeKeywords: ['case'],
  minPrice: null,
  maxPrice: 1000,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
}

const transaction = (id: number, soldAt: string, attributes: Partial<CrawlResult> = {}): CrawlResult => ({
  id,
  crawlSettingId: 1,
  platform: 'mercari',
  externalId: `m${id}`,
  name: `phone ${id}`,
  productUrl: `https://example.com/${id}`,
  thumbnailUrl: null,
  price: 300,
  buyoutPrice: null,
  sold: true,
  soldAt,
  endsAt: null,
  sellerId: null,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
  recencyAt: soldAt,
  ...attributes,
})

const priceLineY = (container: HTMLElement) => container.querySelector('.recharts-reference-line-line')?.getAttribute('y1')

beforeEach(() => vi.clearAllMocks())

describe('日次相場', () => {
  it('表示期間に取引が無ければ、空のグラフの代わりに取引が無いことを示すこと', async () => {
    const user = userEvent.setup()
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={[
          { id: 1, monitorId: 1, date: '2026-11-01', averageTransactionPrice: 300, transactionCount: 1, ...unusedFields },
          ...Array.from({ length: 7 }, (_, index) => ({
            id: index + 2,
            monitorId: 1,
            date: `2026-11-${String(index + 2).padStart(2, '0')}`,
            averageTransactionPrice: null,
            transactionCount: 0,
            ...unusedFields,
          })),
        ]}
        transactions={[]}
      />,
    )
    expect(screen.queryByText('期間内に取引がないため、グラフはありません。')).toBeNull()

    await user.click(screen.getByRole('radio', { name: '7日' }))

    expect(screen.getByText('期間内に取引がないため、グラフはありません。')).toBeInTheDocument()
    expect(screen.getByText('直近の平均取引価格').parentElement).toHaveTextContent('—')
  })

  it('日ごとの結果を計算し、新しい日付から一覧表示すること', async () => {
    vi.mocked(aggregateDailyMarketPrices).mockResolvedValue({
      data: {},
      error: null,
      status: 200,
    })
    const user = userEvent.setup()
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={[
          {
            id: 1,
            monitorId: 1,
            date: '2026-11-01',
            averageTransactionPrice: null,
            transactionCount: 0,
            ...unusedFields,
          },
          {
            id: 2,
            monitorId: 1,
            date: '2026-11-02',
            averageTransactionPrice: 300,
            transactionCount: 2,
            ...unusedFields,
            medianTransactionPrice: 280,
            lowestTransactionPrice: 200,
            highestTransactionPrice: 420,
          },
        ]}
        transactions={[]}
      />,
    )
    expect(screen.getByText('直近の平均取引価格').parentElement).toHaveTextContent('¥30011/2の取引')
    expect(screen.getByText('直近30日の合計').parentElement).toHaveTextContent('取引件数2件')
    await user.click(screen.getByRole('radio', { name: '表' }))
    const rows = screen.getAllByRole('row')
    expect(rows[1]).toHaveTextContent('2026-11-02¥280¥300¥200¥4202件')
    expect(rows[2]).toHaveTextContent('2026-11-01————0件')
    await user.click(screen.getByRole('button', { name: '直近1年を集計' }))
    await waitFor(() => expect(aggregateDailyMarketPrices).toHaveBeenCalledWith(1))
    expect(refresh).toHaveBeenCalled()
  })

  it('表示期間に売れた取引をカードで表示すること', async () => {
    const user = userEvent.setup()
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={Array.from({ length: 8 }, (_, index) => ({
          id: index + 1,
          monitorId: 1,
          date: `2026-11-0${index + 1}`,
          averageTransactionPrice: 300,
          transactionCount: 1,
          ...unusedFields,
        }))}
        transactions={[
          transaction(2, '2026-11-08T12:00:00.000+09:00'),
          transaction(1, '2026-11-01T00:00:00.000+09:00'),
        ]}
      />,
    )
    const heading = screen.getByRole('heading', { name: /取引/ })
    expect(heading).toHaveTextContent('直近30日・2件')
    expect(screen.getAllByRole('article')).toHaveLength(2)
    await user.click(screen.getByRole('radio', { name: '7日' }))
    expect(heading).toHaveTextContent('直近7日・1件')
    expect(screen.getByRole('article')).toHaveTextContent('phone 2')
  })

  it('期間の中央値・最安・最高を、日ごとの値でなく表示期間の取引から求めること', async () => {
    const user = userEvent.setup()
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={Array.from({ length: 8 }, (_, index) => ({
          ...unusedFields,
          id: index + 1, monitorId: 1, date: `2026-11-0${index + 1}`, averageTransactionPrice: 300, transactionCount: 1,
          medianTransactionPrice: 300, lowestTransactionPrice: 300, highestTransactionPrice: 300,
        }))}
        transactions={[
          transaction(4, '2026-11-08T12:00:00.000+09:00', { price: 101 }),
          transaction(3, '2026-11-08T11:00:00.000+09:00', { price: 500 }),
          transaction(2, '2026-11-07T12:00:00.000+09:00', { price: 200 }),
          transaction(1, '2026-11-01T12:00:00.000+09:00', { price: 50 }),
        ]}
      />,
    )
    expect(screen.getByText('取引価格の中央値').parentElement).toHaveTextContent('¥151直近30日の取引')
    expect(screen.getByText('最安取引価格').parentElement).toHaveTextContent('¥50')
    expect(screen.getByText('最高取引価格').parentElement).toHaveTextContent('¥500')

    await user.click(screen.getByRole('radio', { name: '7日' }))

    expect(screen.getByText('取引価格の中央値').parentElement).toHaveTextContent('¥200直近7日の取引')
    expect(screen.getByText('最安取引価格').parentElement).toHaveTextContent('¥101')
  })

  it('サイト別の相場を、表示期間に取引のあるサイトだけ中央値の安い順に表示すること', async () => {
    const user = userEvent.setup()
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={Array.from({ length: 8 }, (_, index) => ({
          id: index + 1, monitorId: 1, date: `2026-11-0${index + 1}`, averageTransactionPrice: 300, transactionCount: 1, ...unusedFields,
        }))}
        transactions={[
          transaction(5, '2026-11-08T12:00:00.000+09:00', { price: 400 }),
          transaction(4, '2026-11-08T11:00:00.000+09:00', { price: 300 }),
          transaction(3, '2026-11-08T10:00:00.000+09:00', { price: 1_100 }),
          transaction(2, '2026-11-08T09:00:00.000+09:00', { price: 350, platform: 'yahoo_auction' }),
          transaction(1, '2026-11-01T12:00:00.000+09:00', { price: 900, platform: 'yahoo_fleamarket' }),
        ]}
      />,
    )
    const siteRows = () => within(screen.getByRole('table', { name: 'サイト別の相場' })).getAllByRole('row').slice(1).map((row) => row.textContent)
    expect(siteRows()).toEqual([
      'ヤフオク¥350¥350¥350¥3501件',
      'メルカリ¥400¥600¥300¥1,1003件',
      'Yahoo!フリマ¥900¥900¥900¥9001件',
    ])

    await user.click(screen.getByRole('radio', { name: '7日' }))

    expect(siteRows()).toHaveLength(2)
  })

  it('1年を選ぶと30日より前の日次相場と取引も表示すること', async () => {
    const user = userEvent.setup()
    const dates = Array.from({ length: 31 }, (_, i) =>
      new Date(Date.UTC(2026, 9, 10 + i)).toISOString().slice(0, 10),
    )
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={dates.map((date, index) => ({
          id: index + 1, monitorId: 1, date, averageTransactionPrice: 300, transactionCount: 1, ...unusedFields,
        }))}
        transactions={[
          transaction(2, `${dates[30]}T12:00:00.000+09:00`),
          transaction(1, `${dates[0]}T12:00:00.000+09:00`),
        ]}
      />,
    )
    const heading = screen.getByRole('heading', { name: /取引/ })
    expect(heading).toHaveTextContent('直近30日・1件')

    await user.click(screen.getByRole('radio', { name: '1年' }))

    expect(heading).toHaveTextContent('直近1年・2件')
    expect(screen.getByText('直近1年・取引件数で加重')).toBeInTheDocument()
    expect(screen.getByText('直近1年の合計').parentElement).toHaveTextContent('取引件数31件')
  })

  it('半年を選ぶと直近182日の日次相場と取引を表示すること', async () => {
    const user = userEvent.setup()
    const dates = Array.from({ length: 183 }, (_, i) =>
      new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10),
    )
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={dates.map((date, index) => ({
          id: index + 1, monitorId: 1, date, averageTransactionPrice: 300, transactionCount: 1, ...unusedFields,
        }))}
        transactions={[
          transaction(3, `${dates[182]}T12:00:00.000+09:00`),
          transaction(2, `${dates[1]}T12:00:00.000+09:00`),
          transaction(1, `${dates[0]}T12:00:00.000+09:00`),
        ]}
      />,
    )
    expect(
      within(screen.getByRole('radiogroup', { name: '表示期間' }))
        .getAllByRole('radio')
        .map((radio) => (radio as HTMLInputElement).labels?.[0]?.textContent),
    ).toEqual(['7日', '14日', '30日', '半年', '1年'])

    await user.click(screen.getByRole('radio', { name: '半年' }))

    expect(screen.getByRole('heading', { name: /取引/ })).toHaveTextContent('直近半年・2件')
    expect(screen.getByText('直近半年・取引件数で加重')).toBeInTheDocument()
    expect(screen.getByText('直近半年の合計').parentElement).toHaveTextContent('取引件数182件')
  })

  it('取引を新しい順に24件ずつ切り替え、表示期間を変えると1ページ目に戻ること', async () => {
    const user = userEvent.setup()
    const dates = Array.from({ length: 28 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`)
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={dates.map((date, i) => ({
          id: i + 1, monitorId: 1, date, averageTransactionPrice: 300, transactionCount: 2, ...unusedFields,
        }))}
        transactions={dates.slice().reverse().flatMap((date, i) => [
          transaction(56 - i * 2, `${date}T12:00:00.000+09:00`),
          transaction(55 - i * 2, `${date}T11:00:00.000+09:00`),
        ])}
      />,
    )

    const pages = within(screen.getByRole('navigation', { name: '取引のページ' }))
    const expectCards = (count: number, firstId: number) => {
      const cards = screen.getAllByRole('article')
      expect(cards).toHaveLength(count)
      cards.forEach((card, i) => expect(within(card).getByText(`phone ${firstId - i}`)).toBeInTheDocument())
    }
    expectCards(24, 56)
    await user.click(pages.getByRole('button', { name: '次へ' }))
    expectCards(24, 32)
    await user.click(pages.getByRole('button', { name: '3ページ' }))
    expectCards(8, 8)
    expect(pages.queryByRole('button', { name: '次へ' })).not.toBeInTheDocument()
    await user.click(pages.getByRole('button', { name: '前へ' }))
    expectCards(24, 32)
    await user.click(screen.getByRole('radio', { name: '14日' }))
    expectCards(24, 56)
    expect(pages.getByRole('button', { name: '1ページ' })).toHaveAttribute('aria-current', 'page')
  })

  it('グラフに、中央値の点と、最安から最高までの範囲を描き、まだ値の無い日は平均だけを描くこと', () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(600)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(220)
    const { container } = render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={[
          { id: 1, monitorId: 1, date: '2026-11-01', averageTransactionPrice: 300, transactionCount: 1, ...unusedFields },
          {
            ...unusedFields, id: 2, monitorId: 1, date: '2026-11-02', averageTransactionPrice: 400, transactionCount: 3,
            medianTransactionPrice: 300, lowestTransactionPrice: 200, highestTransactionPrice: 700,
          },
        ]}
        transactions={[]}
      />,
    )
    const [averageDots, medianDots] = [...container.querySelectorAll('.recharts-line-dots')]
    expect(averageDots.querySelectorAll('.recharts-line-dot')).toHaveLength(2)
    expect(medianDots.querySelectorAll('.recharts-line-dot')).toHaveLength(1)
    const priceChart = container.querySelector('.recharts-wrapper')!
    expect(priceChart.querySelectorAll('.recharts-bar-rectangle path')).toHaveLength(1)
  })

  describe('グラフの販売中の最安値', () => {
    const renderChart = (lowestPrice: number | null) => {
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(600)
      vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(220)
      return render(
        <DailyMarketPriceSection
          monitor={setting}
          lowestPrice={lowestPrice}
          dailyMarketPrices={[300, 320].map((averageTransactionPrice, index) => ({
            id: index + 1, monitorId: 1, date: `2026-11-0${index + 1}`, averageTransactionPrice, transactionCount: 1, ...unusedFields,
          }))}
          transactions={[]}
        />,
      )
    }

    it.each([
      { position: '範囲の下', lowestPrice: 100 },
      { position: '範囲の中', lowestPrice: 310 },
      { position: '範囲の上', lowestPrice: 900 },
    ])('最安値が取引価格の $position にあっても、グラフの中に横線を引き、何の線かを示すこと', ({ lowestPrice }) => {
      const { container } = renderChart(lowestPrice)

      const grid = [...container.querySelectorAll('.recharts-cartesian-grid-horizontal line')]
        .map((line) => Number(line.getAttribute('y1')))
      const y = Number(priceLineY(container))
      expect(y).toBeGreaterThanOrEqual(Math.min(...grid))
      expect(y).toBeLessThanOrEqual(Math.max(...grid))
      expect(screen.getByText(`販売中の最安値 ¥${lowestPrice}`)).toBeInTheDocument()
    })

    it('最安値が無いときは、横線も説明も出さないこと', () => {
      const { container } = renderChart(null)

      expect(container.querySelector('.recharts-cartesian-grid-horizontal')).toBeInTheDocument()
      expect(priceLineY(container)).toBeUndefined()
      expect(screen.queryByText(/販売中の最安値/)).not.toBeInTheDocument()
    })
  })

  it('取引を取得できなかったときも日次相場を表示し、取得失敗を伝えること', () => {
    render(
      <DailyMarketPriceSection
        monitor={setting}
        lowestPrice={null}
        dailyMarketPrices={[
          {
            id: 1,
            monitorId: 1,
            date: '2026-11-01',
            averageTransactionPrice: 300,
            transactionCount: 1,
            ...unusedFields,
          },
        ]}
        transactions={null}
      />,
    )
    expect(screen.getByText('直近30日の合計').parentElement).toHaveTextContent('取引件数1件')
    expect(
      screen.getByText('取引を取得できませんでした。再読み込みしてください。'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.getByText('取引価格の中央値').parentElement).toHaveTextContent('—取引を取得できませんでした')
    expect(screen.queryByRole('table', { name: 'サイト別の相場' })).not.toBeInTheDocument()
  })
})
