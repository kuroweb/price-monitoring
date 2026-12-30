'use client'

import { useRef, useState } from 'react'

import { Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Table, TableScrollContainer, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import { aggregateDailyMarketPrices } from '@/features/product-monitoring/api/monitors'
import type {
  DailyMarketPrice,
  Monitor,
  CrawlResult,
} from '@/features/product-monitoring/api/types'
import { AGGREGATION_DAYS } from '@/features/product-monitoring/lib/aggregation'
import { formatPrice, summarizeTransactions } from '@/features/product-monitoring/lib/transactionPrice'
import { formatDate } from '@/lib/format'

import CrawlResultCard from './CrawlResultCard'
import DailyMarketPriceChart from './DailyMarketPriceChart'
import PlatformTransactionPriceTable from './PlatformTransactionPriceTable'
import ResultPagination from './ResultPagination'

const TRANSACTIONS_PER_PAGE = 24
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

const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const

interface Props {
  monitor: Monitor
  dailyMarketPrices: DailyMarketPrice[]
  transactions: CrawlResult[] | null
  lowestPrice: number | null
}

const summarize = (results: DailyMarketPrice[]) => {
  const daysWithTransactions = results.filter((item) => item.averageTransactionPrice != null)
  const count = daysWithTransactions.reduce((sum, item) => sum + item.transactionCount, 0)
  const total = daysWithTransactions.reduce(
    (sum, item) => sum + item.averageTransactionPrice! * item.transactionCount,
    0,
  )
  return {
    latest: daysWithTransactions.at(-1) ?? null,
    average: count > 0 ? Math.round(total / count) : null,
    count,
  }
}

const StatTile = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <Paper withBorder p='sm'>
    <Text size='xs' c='dimmed'>{label}</Text>
    <Text size='xl' fw={600} lh='2rem'>{value}</Text>
    <Text size='xs' c='dimmed'>{note}</Text>
  </Paper>
)

export default function DailyMarketPriceSection({
  monitor,
  dailyMarketPrices,
  transactions,
  lowestPrice,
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
  const periodTransactions = transactions?.filter(
    (item) => item.soldAt != null && item.soldAt.substring(0, 10) >= results[0]?.date,
  )
  const priceSummary = periodTransactions ? summarizeTransactions(periodTransactions) : null
  const priceNote = periodTransactions ? `直近${periodLabel}の取引` : '取引を取得できませんでした'

  const lastPage = Math.max(1, Math.ceil((periodTransactions?.length ?? 0) / TRANSACTIONS_PER_PAGE))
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
      aria-label={`${monitor.name}の日次相場`}
    >
      <Stack gap='md'>
        <Group justify='space-between' align='flex-start' gap='sm'>
          <Title order={2} size='h4' fw={600}>日次相場</Title>
          <Button size='xs' disabled={busy} onClick={calculate}>
            {busy ? '集計中…' : '直近1年を集計'}
          </Button>
        </Group>

        {dailyMarketPrices.length === 0 ? (
          <Text size='sm'>日次相場はありません。</Text>
        ) : (
          <>
            <SimpleGrid cols={{ base: 2, sm: 3 }} spacing='sm'>
              <StatTile label='取引価格の中央値' value={formatPrice(priceSummary?.median)} note={priceNote} />
              <StatTile label='最安取引価格' value={formatPrice(priceSummary?.lowest)} note={priceNote} />
              <StatTile label='最高取引価格' value={formatPrice(priceSummary?.highest)} note={priceNote} />
              <StatTile
                label='期間の平均取引価格'
                value={formatPrice(summary.average)}
                note={`直近${periodLabel}・取引件数で加重`}
              />
              <StatTile
                label='直近の平均取引価格'
                value={formatPrice(summary.latest?.averageTransactionPrice)}
                note={summary.latest ? `${formatDate(summary.latest.date)}の取引` : '期間内の取引なし'}
              />
              <StatTile label='取引件数' value={`${summary.count}件`} note={`直近${periodLabel}の合計`} />
            </SimpleGrid>

            <Group justify='space-between' gap='xs'>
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
            </Group>

            {view === 'chart' ? (
              <Paper withBorder p='md'>
                {summary.count === 0 ? (
                  <Text size='sm' c='dimmed' py='xl' ta='center'>
                    期間内に取引がないため、グラフはありません。
                  </Text>
                ) : (
                  <DailyMarketPriceChart
                    syncId={`aggregation-${monitor.id}`}
                    results={results}
                    lowestPrice={lowestPrice}
                  />
                )}
              </Paper>
            ) : (
              <Paper withBorder>
                <TableScrollContainer minWidth={480} type='native'>
                  <Table>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>集計日</Table.Th>
                        <Table.Th ta='right'>中央値</Table.Th>
                        <Table.Th ta='right'>平均</Table.Th>
                        <Table.Th ta='right'>最安</Table.Th>
                        <Table.Th ta='right'>最高</Table.Th>
                        <Table.Th ta='right'>取引件数</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {[...results].reverse().map((item) => (
                        <Table.Tr key={item.id}>
                          <Table.Td>{item.date}</Table.Td>
                          <Table.Td ta='right' style={tabularNums}>{formatPrice(item.medianTransactionPrice)}</Table.Td>
                          <Table.Td ta='right' style={tabularNums}>{formatPrice(item.averageTransactionPrice)}</Table.Td>
                          <Table.Td ta='right' style={tabularNums}>{formatPrice(item.lowestTransactionPrice)}</Table.Td>
                          <Table.Td ta='right' style={tabularNums}>{formatPrice(item.highestTransactionPrice)}</Table.Td>
                          <Table.Td ta='right' style={tabularNums}>{item.transactionCount}件</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </TableScrollContainer>
              </Paper>
            )}

            {periodTransactions && periodTransactions.length > 0 && (
              <Stack gap='xs'>
                <Title order={3} size='h5' fw={600}>
                  サイト別の相場
                  <Text span size='xs' fw={400} c='dimmed' ml={8}>直近{periodLabel}・中央値の安い順</Text>
                </Title>
                <PlatformTransactionPriceTable transactions={periodTransactions} />
              </Stack>
            )}

            <Stack gap='xs'>
              <Title order={3} size='h5' fw={600}>
                取引
                {periodTransactions && (
                  <Text span size='xs' fw={400} c='dimmed' ml={8}>
                    直近{periodLabel}・{periodTransactions.length}件
                  </Text>
                )}
              </Title>
              {!periodTransactions ? (
                <Text size='sm' c='dimmed'>
                  取引を取得できませんでした。再読み込みしてください。
                </Text>
              ) : periodTransactions.length === 0 ? (
                <Text size='sm' c='dimmed'>期間内に取引はありません。</Text>
              ) : (
                <>
                  <SimpleGrid
                    component='ul'
                    cols={{ base: 2, sm: 3, lg: 4, xl: 6 }}
                    spacing='sm'
                    m={0}
                    p={0}
                    style={{ listStyle: 'none' }}
                  >
                    {periodTransactions.slice(start, start + TRANSACTIONS_PER_PAGE).map((item) => (
                      <li key={item.id}>
                        <CrawlResultCard crawlResult={item} />
                      </li>
                    ))}
                  </SimpleGrid>
                  <ResultPagination label='取引のページ' page={page} hasMore={page < lastPage} onChange={setTransactionPage} />
                </>
              )}
            </Stack>
          </>
        )}
      </Stack>
    </Paper>
  )
}
