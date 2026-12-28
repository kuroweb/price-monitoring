'use client'

import { useState } from 'react'

import { Anchor, Box, Breadcrumbs, Button, Group, NativeSelect, Paper, SegmentedControl, SimpleGrid, Stack, Text, Title } from '@mantine/core'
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
      <Title order={1} size='h3' style={{ overflowWrap: 'break-word' }}>
        {crawlSetting.name}
      </Title>
      <Paper
        component='section'
        withBorder
        p={{ base: 'sm', sm: 'md' }}
        aria-label={crawlSetting.name}
      >
        <Stack gap='md'>
          <Group justify='space-between' gap='sm'>
            <div>
              <Text size='sm' c='dimmed'>
                {crawlSetting.enabled ? '有効' : '無効'}・サイト{crawlSetting.platforms.length}件・検索結果URL{crawlSetting.searchUrls.length}件・{counts.all}件
              </Text>
            </div>
            <Group gap='xs' wrap='nowrap'>
              <Button variant='subtle' size='xs' onClick={() => setEditing(true)}>
                設定を編集
              </Button>
              <Button size='xs' disabled={busy} onClick={() => sync(crawlSetting.id)}>
                {busy ? '取得中…' : '取得して保存'}
              </Button>
            </Group>
          </Group>
          <Stack gap='xs'>
            <Title order={2} size='h5'>取得の状況</Title>
            <CrawlStatusList crawlStatuses={crawlSetting.crawlStatuses} showPastFailures />
          </Stack>
          {crawlResults.length === 0 ? (
            <Text size='sm'>収集結果はありません。「取得して保存」で取得してください。</Text>
          ) : (
            <>
              <Group justify='space-between' gap={4}>
                <SegmentedControl
                  size='xs'
                  aria-label='販売状態'
                  data={STATUS_FILTERS.map(([value, label]) => ({
                    value,
                    label: (
                      <>
                        {label}
                        <Text span inherit display={{ base: 'block', sm: 'inline' }} fw={400} ml={{ base: 0, sm: 6 }} style={{ fontVariantNumeric: 'tabular-nums' }}>{counts[value]}</Text>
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
                  size='xs'
                  aria-label='並び順'
                  data={SORTS.map(([value, label]) => ({ value, label }))}
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as Sort)
                    setSelectedPage(1)
                  }}
                />
              </Group>
              {visibleResults.length === 0 ? (
                <Text size='sm'>該当する収集結果はありません。</Text>
              ) : (
                <SimpleGrid
                  component='ul'
                  cols={{ base: 2, sm: 3, lg: 4, xl: 6 }}
                  spacing='sm'
                  m={0}
                  p={0}
                  style={{ listStyle: 'none' }}
                >
                  {visibleResults.map((item) => (
                    <Box component='li' key={item.id} miw={0}>
                      <CrawlResultCard
                        crawlResult={item}
                        disabled={busy}
                        onExclude={exclude}
                        onExcludeSeller={excludeSeller}
                        onDelete={remove}
                      />
                    </Box>
                  ))}
                </SimpleGrid>
              )}
              <ResultPagination label='収集結果のページ' page={page} hasMore={page < lastPage} onChange={setSelectedPage} />
            </>
          )}
          <CrawlSettingFormModal
            opened={editing}
            setting={crawlSetting}
            onClose={() => setEditing(false)}
          />
        </Stack>
      </Paper>
    </Stack>
  )
}
