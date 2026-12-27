'use client'

import { useRef, useState } from 'react'

import { Button, Paper, SegmentedControl, Table, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import {
  aggregateDailyMarketPrices,
} from '@/features/product-monitoring/api/actions'
import type {
  DailyMarketPrice,
  Monitor,
  CrawlResult,
} from '@/features/product-monitoring/api/types'
import { AGGREGATION_DAYS } from '@/features/product-monitoring/lib/aggregation'
import { formatDate, formatYen } from '@/lib/format'

import CrawlResultCard from './CrawlResultCard'
import DailyMarketPriceChart from './DailyMarketPriceChart'
import ResultPagination from './ResultPagination'

const TRANSACTIONS_PER_PAGE = 12
const PERIODS = [
  { days: 7, label: '7日' },
  { days: 14, label: '14日' },
  { days: 30, label: '30日' },
  // 1年（365日）の半分を切り捨てた26週
  { days: 182, label: '半年' },
  { days: AGGREGATION_DAYS, label: '1年' },
] as const
type Period = (typeof PERIODS)[number]['days']
type View = 'chart' | 'table'

interface Props {
  monitor: Monitor
  dailyMarketPrices: DailyMarketPrice[]
  transactions: CrawlResult[] | null
}

const summarize = (results: DailyMarketPrice[]) => {
  const purchased = results.filter((item) => item.averageTransactionPrice != null)
  const count = purchased.reduce((sum, item) => sum + item.transactionCount, 0)
  const total = purchased.reduce(
    (sum, item) => sum + item.averageTransactionPrice! * item.transactionCount,
    0,
  )
  return {
    latest: purchased.at(-1) ?? null,
    average: count > 0 ? Math.round(total / count) : null,
    count,
  }
}

export default function DailyMarketPriceSection({
  monitor,
  dailyMarketPrices,
  transactions,
}: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [period, setPeriod] = useState<Period>(30)
  const [transactionPage, setTransactionPage] = useState(1)
  const [view, setView] = useState<View>('chart')
  const inFlightRef = useRef(false)
  const periodLabel = PERIODS.find((item) => item.days === period)!.label
  const results = dailyMarketPrices.slice(-period)
  const summary = summarize(results)
  // sold_at は日本時間の ISO 文字列なので、先頭の日付で表示期間と比べる
  const purchases = transactions?.filter(
    (item) => item.soldAt != null && item.soldAt.substring(0, 10) >= results[0]?.date,
  )

  const lastPage = Math.max(1, Math.ceil((purchases?.length ?? 0) / TRANSACTIONS_PER_PAGE))
  const page = Math.min(transactionPage, lastPage)
  const start = (page - 1) * TRANSACTIONS_PER_PAGE

  const calculate = async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setBusy(true)
    try {
      const result = await aggregateDailyMarketPrices(monitor.id)
      if (result.status !== 200) {
        notifications.show({ color: 'red', message: '集計に失敗しました' })
        return
      }
      notifications.show({ color: 'green', message: '直近1年を集計しました' })
      router.refresh()
    } catch {
      notifications.show({ color: 'red', message: '通信に失敗しました' })
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }

  return (
    <Paper
      component='section'
      withBorder
      p='md'
      className='space-y-4'
      aria-label={`${monitor.name}の日次相場`}
    >
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <h2 className='text-lg font-semibold'>日次相場</h2>
        <div className='flex gap-2'>
          <Button size='xs' disabled={busy} onClick={calculate}>
            {busy ? '集計中…' : '直近1年を集計'}
          </Button>
        </div>
      </div>

      {dailyMarketPrices.length === 0 ? (
        <p className='text-sm'>日次相場はありません。</p>
      ) : (
        <>
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
            <Paper withBorder p='md'>
              <p className='text-xs opacity-70'>直近の平均取引価格</p>
              <p className='text-2xl font-semibold'>
                {summary.latest ? formatYen(summary.latest.averageTransactionPrice!) : '—'}
              </p>
              <p className='text-xs opacity-70'>
                {summary.latest ? `${formatDate(summary.latest.date)}の取引` : '期間内の取引なし'}
              </p>
            </Paper>
            <Paper withBorder p='md'>
              <p className='text-xs opacity-70'>期間の平均取引価格</p>
              <p className='text-2xl font-semibold'>
                {summary.average != null ? formatYen(summary.average) : '—'}
              </p>
              <p className='text-xs opacity-70'>直近{periodLabel}・取引件数で加重</p>
            </Paper>
            <Paper withBorder p='md'>
              <p className='text-xs opacity-70'>取引件数</p>
              <p className='text-2xl font-semibold'>{summary.count}件</p>
              <p className='text-xs opacity-70'>直近{periodLabel}の合計</p>
            </Paper>
          </div>

          <div className='flex flex-wrap items-center justify-between gap-2'>
            <SegmentedControl
              size='xs'
              aria-label='表示期間'
              data={PERIODS.map(({ days, label }) => ({ value: days, label }))}
              value={period}
              onChange={(days) => {
                setPeriod(days)
                setTransactionPage(1)
              }}
            />
            <SegmentedControl
              size='xs'
              aria-label='表示形式'
              data={[
                { value: 'chart', label: 'グラフ' },
                { value: 'table', label: '表' },
              ]}
              value={view}
              onChange={setView}
            />
          </div>

          {view === 'chart' ? (
            <Paper withBorder p='md'>
              {summary.count === 0 ? (
                <Text size='sm' c='dimmed' className='py-8 text-center'>
                  期間内に取引がないため、グラフはありません。
                </Text>
              ) : (
                <DailyMarketPriceChart
                  syncId={`aggregation-${monitor.id}`}
                  results={results}
                />
              )}
            </Paper>
          ) : (
            <Paper withBorder className='overflow-x-auto'>
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>集計日</Table.Th>
                    <Table.Th className='text-right'>平均取引価格</Table.Th>
                    <Table.Th className='text-right'>取引件数</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {[...results].reverse().map((item) => (
                    <Table.Tr key={item.id}>
                      <Table.Td>{item.date}</Table.Td>
                      <Table.Td className='text-right tabular-nums'>
                        {item.averageTransactionPrice == null
                          ? '—'
                          : formatYen(item.averageTransactionPrice)}
                      </Table.Td>
                      <Table.Td className='text-right tabular-nums'>{item.transactionCount}件</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Paper>
          )}

          <div className='space-y-2'>
            <h3 className='font-semibold'>
              取引
              {purchases && (
                <span className='ml-2 text-xs font-normal opacity-70'>
                  直近{periodLabel}・{purchases.length}件
                </span>
              )}
            </h3>
            {!purchases ? (
              <p className='text-sm opacity-70'>
                取引を取得できませんでした。再読み込みしてください。
              </p>
            ) : purchases.length === 0 ? (
              <p className='text-sm opacity-70'>期間内に取引はありません。</p>
            ) : (
              <>
                <ul className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6'>
                  {purchases.slice(start, start + TRANSACTIONS_PER_PAGE).map((item) => (
                    <li key={item.id} className='min-w-0'>
                      <CrawlResultCard crawlResult={item} />
                    </li>
                  ))}
                </ul>
                <ResultPagination label='取引のページ' page={page} hasMore={page < lastPage} onChange={setTransactionPage} />
              </>
            )}
          </div>
        </>
      )}
    </Paper>
  )
}
