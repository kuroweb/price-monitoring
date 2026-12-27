'use client'

import { useState } from 'react'

import { Anchor, Breadcrumbs, Button, NativeSelect, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'

import type {
  CrawlResult,
  CrawlSetting,
} from '@/features/product-monitoring/api/types'
import CrawlSettingFormModal from '@/features/product-monitoring/components/CrawlSettingFormModal'

import { useCrawlResultActions } from '../hooks/useCrawlResultActions'

import CrawlResultCard from './CrawlResultCard'
import CrawlStatusList from './CrawlStatusList'
import ResultPagination from './ResultPagination'

const RESULTS_PER_PAGE = 12

const STATUS_FILTERS = [
  ['all', 'すべて'],
  ['on_sale', '販売中'],
  ['sold', '売り切れ'],
] as const
type StatusFilter = (typeof STATUS_FILTERS)[number][0]

const SORTS = [
  ['newest', '新着順'],
  ['price_asc', '価格の安い順'],
  ['price_desc', '価格の高い順'],
] as const
type Sort = (typeof SORTS)[number][0]

const matchesStatus = (item: CrawlResult, filter: StatusFilter) =>
  filter === 'all' || (filter === 'sold' ? item.sold === true : item.sold === false)

const sortResults = (items: CrawlResult[], sort: Sort) => {
  if (sort === 'newest') return items

  const direction = sort === 'price_asc' ? 1 : -1
  return [...items].sort((a, b) => direction * (a.price - b.price) || b.id - a.id)
}

interface Props {
  crawlSetting: CrawlSetting
  crawlResults: CrawlResult[]
}

export default function CrawlSettingDetail({
  crawlSetting,
  crawlResults,
}: Props) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<Sort>('newest')
  const [selectedPage, setSelectedPage] = useState(1)
  const [editing, setEditing] = useState(false)
  const { busy, sync, exclude, excludeSeller, remove } = useCrawlResultActions()

  const counts = {
    all: crawlResults.length,
    on_sale: crawlResults.filter((item) => matchesStatus(item, 'on_sale')).length,
    sold: crawlResults.filter((item) => matchesStatus(item, 'sold')).length,
  }
  const matchingResults = sortResults(
    crawlResults.filter((item) => matchesStatus(item, statusFilter)),
    sort,
  )
  const lastPage = Math.max(1, Math.ceil(matchingResults.length / RESULTS_PER_PAGE))
  const page = Math.min(selectedPage, lastPage)
  const start = (page - 1) * RESULTS_PER_PAGE
  const visibleResults = matchingResults.slice(start, start + RESULTS_PER_PAGE)

  return (
    <Stack gap='sm'>
      <nav aria-label='パンくずリスト'>
        <Breadcrumbs>
          <Anchor component={Link} href='/product-monitoring/crawl-settings' size='sm'>
            収集設定
          </Anchor>
          <Text size='sm' c='dimmed' aria-current='page'>
            {crawlSetting.name}
          </Text>
        </Breadcrumbs>
      </nav>
      <Title order={1} size='h3' className='break-words'>
        {crawlSetting.name}
      </Title>
      <Paper
        component='section'
        withBorder
        p='md'
        className='space-y-4'
        aria-label={crawlSetting.name}
      >
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div>
            <Text size='sm' c='dimmed'>
              {crawlSetting.enabled ? '有効' : '無効'}・サイト{crawlSetting.platforms.length}件・検索結果URL{crawlSetting.searchUrls.length}件・{counts.all}件
            </Text>
          </div>
          <div className='flex gap-2'>
            <Button variant='subtle' size='xs' onClick={() => setEditing(true)}>
              設定を編集
            </Button>
            <Button size='xs' disabled={busy} onClick={() => sync(crawlSetting.id)}>
              {busy ? '取得中…' : '取得して保存'}
            </Button>
          </div>
        </div>
        <div className='space-y-2'>
          <Title order={2} size='h5'>取得の状況</Title>
          <CrawlStatusList crawlStatuses={crawlSetting.crawlStatuses} showPastFailures />
        </div>
        {crawlResults.length === 0 ? (
          <Text size='sm'>収集結果はありません。「取得して保存」で取得してください。</Text>
        ) : (
          <>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <SegmentedControl
                aria-label='販売状態'
                data={STATUS_FILTERS.map(([value, label]) => ({
                  value,
                  label: (
                    <>
                      {label}
                      <Text span inherit fw={400} ml={6} className='tabular-nums'>{counts[value]}</Text>
                    </>
                  ),
                }))}
                value={statusFilter}
                onChange={(value) => {
                  setStatusFilter(value)
                  setSelectedPage(1)
                }}
              />
              <NativeSelect
                aria-label='並び順'
                data={SORTS.map(([value, label]) => ({ value, label }))}
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as Sort)
                  setSelectedPage(1)
                }}
              />
            </div>
            {visibleResults.length === 0 ? (
              <Text size='sm'>該当する収集結果はありません。</Text>
            ) : (
              <ul className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6'>
                {visibleResults.map((item) => (
                  <li key={item.id} className='min-w-0'>
                    <CrawlResultCard
                      crawlResult={item}
                      disabled={busy}
                      onExclude={exclude}
                      onExcludeSeller={excludeSeller}
                      onDelete={remove}
                    />
                  </li>
                ))}
              </ul>
            )}
            <ResultPagination label='収集結果のページ' page={page} hasMore={page < lastPage} onChange={setSelectedPage} />
          </>
        )}
        {editing && (
          <CrawlSettingFormModal
            setting={crawlSetting}
            onClose={() => setEditing(false)}
          />
        )}
      </Paper>
    </Stack>
  )
}
