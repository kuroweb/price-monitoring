'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'

import {
  Anchor,
  Badge,
  Box,
  Breadcrumbs,
  Button,
  Flex,
  Group,
  NativeSelect,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import Link from 'next/link'
import { useQueryStates } from 'nuqs'

import { getMonitorCrawlResults } from '@/features/product-monitoring/api/actions'
import type {
  CrawlResult,
  DailyMarketPrice,
  GetMonitorSummary,
  Monitor,
  MonitorCrawlResultSort,
  MonitorSaleStatus,
} from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'
import DailyMarketPriceSection from '@/features/product-monitoring/components/DailyMarketPriceSection'
import MonitorFormModal from '@/features/product-monitoring/components/MonitorFormModal'
import ResultPagination from '@/features/product-monitoring/components/ResultPagination'
import { useCrawlResultActions } from '@/features/product-monitoring/hooks/useCrawlResultActions'
import {
  crawlResultListParsers,
  type CrawlResultListQuery,
} from '@/features/product-monitoring/lib/crawlResultListParsers'
import { formatPercentDiff, formatYen } from '@/lib/format'

const STATUS_FILTERS = [
  ['all', 'すべて'],
  ['on_sale', '販売中'],
  ['sold', '売り切れ'],
] as const
type StatusFilter = MonitorSaleStatus

const SORTS = [
  ['newest', '新着順'],
  ['price_asc', '価格の安い順'],
  ['price_desc', '価格の高い順'],
] as const
type Sort = MonitorCrawlResultSort

const breakWord = { overflowWrap: 'break-word' } as const
const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const

type Props = {
  monitor: Monitor
  query: CrawlResultListQuery
  summary: GetMonitorSummary | null
  crawlResults: CrawlResult[] | null
  hasMore: boolean
  dailyMarketPrices: DailyMarketPrice[] | null
  transactions: CrawlResult[] | null
  discordConfigured: boolean
}

export default function MonitorDetail({
  monitor,
  query,
  summary,
  crawlResults,
  hasMore: initialHasMore,
  dailyMarketPrices,
  transactions,
  discordConfigured,
}: Props) {
  const [editing, setEditing] = useState(false)
  const [urlQuery, setUrlQuery] = useQueryStates(crawlResultListParsers)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(query.sale_status)
  const [sort, setSort] = useState<Sort>(query.sort)
  const [items, setItems] = useState<CrawlResult[] | null>(crawlResults)
  const [page, setPage] = useState(query.page)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [serverPage, setServerPage] = useState({ crawlResults, hasMore: initialHasMore })
  const requestSeqRef = useRef(0)
  const { busy, exclude, excludeSeller, remove } = useCrawlResultActions()

  if (crawlResults !== serverPage.crawlResults || initialHasMore !== serverPage.hasMore) {
    requestSeqRef.current += 1
    setServerPage({ crawlResults, hasMore: initialHasMore })
    setStatusFilter(query.sale_status)
    setSort(query.sort)
    setItems(crawlResults)
    setPage(query.page)
    setHasMore(initialHasMore)
    setLoading(false)
    setFailed(false)
  }

  const fetchPage = async (nextStatus: StatusFilter, nextSort: Sort, nextPage: number) => {
    const seq = ++requestSeqRef.current
    setLoading(true)
    setFailed(false)
    try {
      const result = await getMonitorCrawlResults(monitor.id, {
        saleStatus: nextStatus,
        sort: nextSort,
        page: nextPage,
      })
      if (seq !== requestSeqRef.current) return
      const data = result.data
      if (!data) {
        setFailed(true)
        return
      }
      setItems(data.crawlResults)
      setStatusFilter(nextStatus)
      setSort(nextSort)
      setPage(nextPage)
      setHasMore(Boolean(data.hasMore))
      void setUrlQuery({ sale_status: nextStatus, sort: nextSort, page: nextPage }).catch(() => {
        // 結果は出ている。アドレスの更新失敗では切り替えを失敗にしない。
      })
      return data
    } catch {
      if (seq !== requestSeqRef.current) return
      setFailed(true)
    } finally {
      if (seq === requestSeqRef.current) setLoading(false)
    }
  }

  const reconcile = useEffectEvent(async () => {
    const { sale_status: urlStatus, sort: urlSort, page: urlPage } = urlQuery
    // ブラウザの「戻る」では、最初に開いたときの条件の結果が渡される
    const stale = urlStatus !== query.sale_status || urlSort !== query.sort || urlPage !== query.page
    const shown = stale ? (await fetchPage(urlStatus, urlSort, urlPage))?.crawlResults : crawlResults
    if (shown?.length !== 0 || urlPage === 1) return
    const previous = await fetchPage(urlStatus, urlSort, urlPage - 1)
    if (previous?.crawlResults.length === 0 && urlPage > 2) await fetchPage(urlStatus, urlSort, 1)
  })
  useEffect(() => {
    void reconcile()
  }, [crawlResults])

  const changeStatus = (value: StatusFilter) => {
    if (loading || value === statusFilter) return
    return fetchPage(value, sort, 1)
  }

  const changeSort = (value: Sort) => {
    if (loading || value === sort) return
    return fetchPage(statusFilter, value, 1)
  }

  const changePage = (nextPage: number) => {
    if (loading || nextPage < 1 || nextPage === page || (nextPage > page && !hasMore)) return
    return fetchPage(statusFilter, sort, nextPage)
  }

  const priceRange = monitor.minPrice != null || monitor.maxPrice != null
    ? `${monitor.minPrice != null ? formatYen(monitor.minPrice) : '下限なし'} 〜 ${monitor.maxPrice != null ? formatYen(monitor.maxPrice) : '上限なし'}`
    : '指定なし'
  const criteria = [
    ['必須語', monitor.requiredKeywords.join('、') || '指定なし', breakWord],
    ['除外語', monitor.negativeKeywords.join('、') || '指定なし', breakWord],
    ['価格帯', priceRange, tabularNums],
  ] as const
  const lowest = summary?.lowestPrice
  const average = summary?.recentAverageTransactionPrice
  const untouched = statusFilter === 'all' && sort === 'newest' && page === 1 && !failed

  return (
    <Stack gap='md'>
      <nav aria-label='パンくずリスト'>
        <Breadcrumbs>
          <Anchor component={Link} href='/product-monitoring/monitors' size='sm'>モニター</Anchor>
          <Text size='sm' c='dimmed' aria-current='page'>{monitor.name}</Text>
        </Breadcrumbs>
      </nav>

      <Stack gap='xs'>
        <Flex component='header' wrap={{ base: 'nowrap', sm: 'wrap' }} align='flex-start' justify='space-between' gap='md'>
          <Box miw={0}>
            <Title order={1} size='h3' style={breakWord}>{monitor.name}</Title>
          </Box>
          <Button variant='subtle' size='xs' flex='none' onClick={() => setEditing(true)}>
            設定を編集
          </Button>
        </Flex>
        <SimpleGrid component='dl' cols={2} spacing='md' m={0} maw={400}>
          <div>
            <Text component='dt' size='xs' c='dimmed'>販売中の最安値</Text>
            <Text component='dd' size='xl' fw={600} mt={4} style={tabularNums}>
              {summary === null ? '取得失敗' : lowest != null ? formatYen(lowest) : '—'}
              {lowest != null && average != null && (
                <>
                  {' '}
                  <Text span size='xs' fw={600} textWrap='nowrap'>{formatPercentDiff(lowest, average)}</Text>
                </>
              )}
            </Text>
            {lowest == null && (
              <Text size='xs' c='dimmed' mt={4}>{summary === null ? '再読み込みしてください' : '該当する収集結果なし'}</Text>
            )}
          </div>
          <div>
            <Text component='dt' size='xs' c='dimmed'>直近30日の平均取引価格</Text>
            <Text component='dd' size='xl' fw={600} mt={4} style={tabularNums}>
              {summary === null ? '取得失敗' : average != null ? formatYen(average) : '—'}
            </Text>
            {average == null && <Text size='xs' c='dimmed' mt={4}>{summary === null ? '再読み込みしてください' : '集計データなし'}</Text>}
          </div>
        </SimpleGrid>
      </Stack>

      <Paper component='section' withBorder p='md' aria-labelledby='watch-conditions'>
        <Group justify='space-between' gap='xs'>
          <Title id='watch-conditions' order={2} size='h5' fw={600}>抽出条件</Title>
          <Group gap='xs'>
            <Badge
              size='sm'
              color={monitor.enabled ? 'green' : 'gray'}
              variant={monitor.enabled ? 'filled' : 'outline'}
            >
              {monitor.enabled ? '最安値の通知評価：有効' : '最安値の通知評価：停止中'}
            </Badge>
            <Badge
              size='sm'
              color={monitor.newestNotificationEnabled ? 'green' : 'gray'}
              variant={monitor.newestNotificationEnabled ? 'filled' : 'outline'}
            >
              {monitor.newestNotificationEnabled ? '新着の通知評価：有効' : '新着の通知評価：停止中'}
            </Badge>
          </Group>
        </Group>
        <SimpleGrid
          component='dl'
          cols={{ base: 1, sm: 3 }}
          spacing='md'
          verticalSpacing={{ base: 4, sm: 'md' }}
          mt={{ base: 'sm', sm: 'md' }}
          mb={0}
          fz='sm'
        >
          {criteria.map(([label, value, style]) => (
            <Flex key={label} direction={{ base: 'row', sm: 'column' }} gap={{ base: 'sm', sm: 4 }}>
              <Text component='dt' inherit c='dimmed' flex='none'>{label}</Text>
              <Text component='dd' inherit miw={0} style={style}>{value}</Text>
            </Flex>
          ))}
        </SimpleGrid>
        {(monitor.enabled || monitor.newestNotificationEnabled) && !discordConfigured && (
          <Text size='sm' c='yellow' mt='md'>Discord通知は利用できません。送信先を確認してください。</Text>
        )}
      </Paper>

      <Paper component='section' withBorder p='md' aria-labelledby='watch-listings'>
        <Stack gap='md'>
          <Title id='watch-listings' order={2} size='h4' fw={600}>収集結果</Title>
          {items === null ? (
            <Text role='alert' size='sm' c='red'>収集結果を取得できませんでした。再読み込みしてください。</Text>
          ) : items.length === 0 && untouched ? (
            <Text size='sm' c='dimmed' px='md' py='xl' ta='center'>条件に一致する収集結果はありません。</Text>
          ) : (
            <>
              {/* 幅360pxで2段に折れないよう、足りない分だけ左右の余白へ広げる */}
              <Group justify='space-between' gap={4} mx='clamp(-4px, (100% - 270px) / 2, 0px)'>
                <SegmentedControl
                  size='xs'
                  aria-label='販売状態'
                  data={STATUS_FILTERS.map(([value, label]) => ({ value, label }))}
                  value={statusFilter}
                  // disabled にすると、矢印キーで切り替えた直後にフォーカスが外れる
                  readOnly={loading}
                  onChange={changeStatus}
                />
                <NativeSelect
                  size='xs'
                  aria-label='並び順'
                  data={SORTS.map(([value, label]) => ({ value, label }))}
                  value={sort}
                  disabled={loading}
                  onChange={(event) => changeSort(event.currentTarget.value as Sort)}
                />
              </Group>
              {failed && (
                <Text role='alert' size='sm' c='red'>収集結果を取得できませんでした。もう一度試してください。</Text>
              )}
              {!failed && items.length === 0 && (
                <Text size='sm' opacity={loading ? 0.5 : undefined}>該当する収集結果はありません。</Text>
              )}
              {items.length > 0 && (
                <SimpleGrid
                  component='ul'
                  cols={{ base: 2, sm: 3, lg: 4, xl: 6 }}
                  spacing='sm'
                  m={0}
                  p={0}
                  opacity={loading ? 0.5 : undefined}
                  aria-busy={loading}
                  style={{ listStyle: 'none' }}
                >
                  {items.map((item) => (
                    <li key={item.id}>
                      <CrawlResultCard crawlResult={item} disabled={busy} onExclude={exclude} onExcludeSeller={excludeSeller} onDelete={remove} />
                    </li>
                  ))}
                </SimpleGrid>
              )}
              <ResultPagination label='収集結果のページ' page={page} hasMore={hasMore} disabled={loading} onChange={changePage} />
            </>
          )}
        </Stack>
      </Paper>

      {dailyMarketPrices === null ? (
        <Paper component='section' withBorder p='md' aria-label='日次相場'>
          <Title order={2} size='h4' fw={600}>日次相場</Title>
          <Text role='alert' size='sm' c='red' mt='sm'>日次相場を取得できませんでした。再読み込みしてください。</Text>
        </Paper>
      ) : (
        <DailyMarketPriceSection
          monitor={monitor}
          dailyMarketPrices={dailyMarketPrices}
          transactions={transactions}
          lowestPrice={lowest ?? null}
        />
      )}
      <MonitorFormModal opened={editing} monitor={monitor} onClose={() => setEditing(false)} />
    </Stack>
  )
}
