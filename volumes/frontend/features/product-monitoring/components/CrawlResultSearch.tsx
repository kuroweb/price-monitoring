'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import {
  Box,
  Button,
  CloseButton,
  Divider,
  Fieldset,
  Flex,
  Grid,
  Group,
  NativeSelect,
  NumberInput,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
  VisuallyHidden,
} from '@mantine/core'

import { searchCrawlResults } from '@/features/product-monitoring/api/crawlResults'
import type {
  ExtractionCriteria,
  MonitorCrawlResultSort,
  MonitorSaleStatus,
  SearchCrawlResultsPage,
} from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'
import MonitorFormModal from '@/features/product-monitoring/components/MonitorFormModal'
import ResultPagination from '@/features/product-monitoring/components/ResultPagination'
import { useCrawlResultActions } from '@/features/product-monitoring/hooks/useCrawlResultActions'
import {
  isInitialCrawlResultSearchQuery,
  useCrawlResultSearchQuery,
} from '@/features/product-monitoring/hooks/useCrawlResultSearchQuery'
import { toPrice } from '@/features/product-monitoring/lib/price'
import { formatWords, words } from '@/features/product-monitoring/lib/words'
import { formatYen } from '@/lib/format'

const STATUS_FILTERS = [
  ['all', 'すべて'],
  ['on_sale', '販売中'],
  ['sold', '売り切れ'],
] as const
const SORTS = [
  ['newest', '新着順'],
  ['price_asc', '価格の安い順'],
  ['price_desc', '価格の高い順'],
] as const
const PRICE_FIELDS = [
  ['minPrice', '最低価格（円）'],
  ['maxPrice', '最高価格（円）'],
] as const

type SearchInput = Pick<ExtractionCriteria, 'minPrice' | 'maxPrice'> & {
  required: string
  excluded: string
}

type Criterion = {
  text: string
  cleared: Partial<SearchInput>
}

type DisplayedSearch = {
  input: SearchInput
  saleStatus: MonitorSaleStatus
  sort: MonitorCrawlResultSort
  results: SearchCrawlResultsPage
}

function extractionCriteria({ required, excluded, minPrice, maxPrice }: SearchInput): ExtractionCriteria {
  return { requiredKeywords: words(required), negativeKeywords: words(excluded), minPrice, maxPrice }
}

function filterCriteria({ negativeKeywords, minPrice, maxPrice }: ExtractionCriteria): Criterion[] {
  const criteria: Criterion[] = []
  if (negativeKeywords.length) {
    criteria.push({ text: `除外：${formatWords(negativeKeywords)}`, cleared: { excluded: '' } })
  }
  if (minPrice != null || maxPrice != null) {
    criteria.push({
      text: `価格：${minPrice == null ? '下限なし' : formatYen(minPrice)}〜${maxPrice == null ? '上限なし' : formatYen(maxPrice)}`,
      cleared: { minPrice: null, maxPrice: null },
    })
  }
  return criteria
}

type CriteriaSummaryProps = {
  label: string
  criteria: Criterion[]
  disabled?: boolean
  onRemove?: (cleared: Partial<SearchInput>) => void
}

function CriteriaSummary({ label, criteria, disabled, onRemove }: CriteriaSummaryProps) {
  return (
    <Flex wrap='wrap' align='center' columnGap='xs' rowGap={6} fz='sm'>
      <Text span inherit c='dimmed'>{label}</Text>
      <Flex component='ul' wrap='wrap' gap={6} miw={0} m={0} p={0} style={{ listStyle: 'none' }}>
        {criteria.map(({ text, cleared }) => (
          <Paper key={text} component='li' withBorder pl='xs' pr={onRemove ? 0 : 'xs'} fz='xs' maw='100%'>
            <Group gap={4} wrap='nowrap'>
              <Text span inherit miw={0} py={4} style={{ overflowWrap: 'anywhere' }}>{text}</Text>
              {onRemove && (
                <CloseButton
                  aria-label={`「${text}」の条件を外す`}
                  disabled={disabled}
                  onClick={() => onRemove(cleared)}
                />
              )}
            </Group>
          </Paper>
        ))}
      </Flex>
    </Flex>
  )
}

export default function CrawlResultSearch() {
  const [query, setQuery] = useCrawlResultSearchQuery()
  const [input, setInput] = useState<SearchInput>({
    required: query.required, excluded: query.excluded, minPrice: query.min_price, maxPrice: query.max_price,
  })
  const [displayed, setDisplayed] = useState<DisplayedSearch | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [creatingMonitor, setCreatingMonitor] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inFlightRef = useRef(false)
  const urlUpdateRef = useRef<Promise<unknown>>(null)
  const filterToggleRef = useRef<HTMLButtonElement>(null)
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null)
  const draftFilters = filterCriteria(extractionCriteria(input))
  const appliedCriteria = displayed && extractionCriteria(displayed.input)
  const appliedFilters = appliedCriteria
    ? [...(appliedCriteria.requiredKeywords.length
        ? [{ text: `必須：${formatWords(appliedCriteria.requiredKeywords)}`, cleared: { required: '' } }]
        : []),
      ...filterCriteria(appliedCriteria)]
    : []
  const showDraftFilters = !filtersOpen && draftFilters.length > 0 &&
    (!displayed || input.excluded !== displayed.input.excluded ||
      input.minPrice !== displayed.input.minPrice || input.maxPrice !== displayed.input.maxPrice)

  const change = (patch: Partial<SearchInput>) => setInput((value) => ({ ...value, ...patch }))

  const dismissFilters = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing) return

    event.preventDefault()
    setFiltersOpen(false)
    filterToggleRef.current?.focus()
  }

  const search = async (
    submitted: SearchInput, saleStatus: MonitorSaleStatus, sort: MonitorCrawlResultSort, page: number,
  ) => {
    if (inFlightRef.current) return

    inFlightRef.current = true
    setLoading(true)
    setError('')
    try {
      const response = await searchCrawlResults({ ...extractionCriteria(submitted), saleStatus, sort, page })
      if (response.data) {
        setDisplayed({ input: submitted, saleStatus, sort, results: response.data })
        // 待つと検索中の無効化がフォーカスを外し、失敗すると成功した検索まで失敗になるので待たない
        urlUpdateRef.current = setQuery({
          required: submitted.required,
          excluded: submitted.excluded,
          min_price: submitted.minPrice,
          max_price: submitted.maxPrice,
          sale_status: saleStatus,
          sort,
          page,
        }).catch(() => {
          // 結果は出ている。アドレスの更新失敗では検索を失敗にしない。
        })
        return response.data
      }
      setError(response.error?.message ?? '収集結果を取得できませんでした。')
    } catch {
      setError('収集結果を取得できませんでした。再試行してください。')
    } finally {
      setLoading(false)
      inFlightRef.current = false
    }
  }

  const removeCriterion = async (cleared: Partial<SearchInput>) => {
    if (!displayed) return

    // 押したボタンは検索中の無効化と再表示で消えるので、先にフォーカスを移す
    resultsHeadingRef.current?.focus({ preventScroll: true })
    const next = { ...displayed.input, ...cleared }
    if (await search(next, displayed.saleStatus, displayed.sort, 1)) setInput(next)
  }

  const restoreQueryRef = useRef(query)
  const searchRef = useRef(search)
  useEffect(() => {
    const initial = restoreQueryRef.current
    if (isInitialCrawlResultSearchQuery(initial)) return
    void searchRef.current(
      {
        required: initial.required,
        excluded: initial.excluded,
        minPrice: initial.min_price,
        maxPrice: initial.max_price,
      },
      initial.sale_status,
      initial.sort,
      initial.page,
    )
  }, [])

  const { busy, exclude, excludeSeller, remove } = useCrawlResultActions(async () => {
    if (!displayed) return
    const { input, saleStatus, sort } = displayed
    const results = await search(input, saleStatus, sort, displayed.results.page)
    // 空のページが残ると前のページへ戻れない
    if (results && results.crawlResults.length === 0 && results.page > 1) {
      await search(input, saleStatus, sort, results.page - 1)
    }
    // 画面の取り直し中にアドレスが変わると Next.js がページ全体を読み込み直すので、先にアドレスの更新を終える
    await urlUpdateRef.current
  })
  const pending = loading || busy

  return (
    <Stack>
      <Stack gap='sm' maw='48rem'>
        <Title order={1} size='h3'>収集結果を検索</Title>
        <form
          aria-label='検索条件'
          onSubmit={(event) => {
            event.preventDefault()
            void search(input, displayed?.saleStatus ?? 'all', displayed?.sort ?? 'newest', 1)
          }}
        >
          <Fieldset disabled={pending} variant='unstyled' m={0} miw={0}>
            <Stack gap='sm'>
              <Group align='flex-start' gap='xs' wrap='nowrap'>
                <Box flex={1} miw={0}>
                  <TextInput
                    size='md'
                    aria-label='必須語'
                    placeholder='例：iPad 64GB'
                    aria-describedby='search-keyword-help'
                    value={input.required}
                    onChange={(event) => change({ required: event.target.value })}
                  />
                  <VisuallyHidden id='search-keyword-help'>
                    スペースで区切った語句をすべて含む商品を検索します。
                  </VisuallyHidden>
                </Box>
                <Button type='submit' size='md' px='sm' miw={{ sm: 96 }}>検索</Button>
                <Button
                  size='md'
                  px='sm'
                  variant={filtersOpen ? 'light' : 'default'}
                  ref={filterToggleRef}
                  aria-expanded={filtersOpen}
                  aria-controls='search-optional-filters'
                  onClick={() => setFiltersOpen(!filtersOpen)}
                  onKeyDown={filtersOpen ? dismissFilters : undefined}
                >
                  絞り込み
                </Button>
              </Group>
              <Fieldset
                id='search-optional-filters'
                variant='unstyled'
                m={0}
                miw={0}
                disabled={!filtersOpen}
                hidden={!filtersOpen}
              >
                <Paper withBorder p={{ base: 'sm', sm: 'md' }}>
                  <Stack gap='sm'>
                    <Grid gap='sm'>
                      <Grid.Col span={{ base: 12, lg: 6 }}>
                        <TextInput
                          size='md'
                          label='除外語'
                          placeholder='例：ジャンク ケース'
                          value={input.excluded}
                          onChange={(event) => change({ excluded: event.target.value })}
                          onKeyDown={dismissFilters}
                        />
                      </Grid.Col>
                      {PRICE_FIELDS.map(([field, label]) => (
                        <Grid.Col key={field} span={{ base: 6, lg: 3 }}>
                          <NumberInput
                            size='md'
                            label={label}
                            thousandSeparator
                            hideControls
                            min={0}
                            allowNegative={false}
                            allowDecimal={false}
                            value={input[field] ?? ''}
                            onChange={(value) => change({ [field]: toPrice(value) })}
                            onKeyDown={dismissFilters}
                          />
                        </Grid.Col>
                      ))}
                    </Grid>
                    <Button
                      type='submit'
                      size='sm'
                      variant='outline'
                      style={{ alignSelf: 'flex-start' }}
                      onKeyDown={dismissFilters}
                    >
                      絞り込んで検索
                    </Button>
                  </Stack>
                </Paper>
              </Fieldset>
            </Stack>
          </Fieldset>
        </form>
        {showDraftFilters && <CriteriaSummary label='未送信の絞り込み' criteria={draftFilters} />}
      </Stack>
      {(displayed || loading || error) && <Divider />}
      {(displayed || loading || error) && (
        <Flex component='section' direction='column' gap='sm' aria-label='検索結果'>
          <Flex component='header' wrap='wrap' align='center' justify='space-between' gap='sm'>
            <Title ref={resultsHeadingRef} order={2} size='h4' tabIndex={-1}>検索結果</Title>
            {displayed && (
              <Button
                variant='outline'
                disabled={pending}
                onClick={() => setCreatingMonitor(true)}
              >
                この条件でモニターを作成
              </Button>
            )}
          </Flex>
          {loading && <Text role='status' size='sm' c='dimmed'>検索中…</Text>}
          {error && <Text role='alert' size='sm' c='red'>{error}</Text>}
          {displayed && appliedFilters.length > 0 && (
            <CriteriaSummary
              label='適用中'
              criteria={appliedFilters}
              disabled={pending}
              onRemove={(cleared) => void removeCriterion(cleared)}
            />
          )}
          {displayed && (
            <Group justify='space-between' gap='xs'>
              <SegmentedControl
                size='xs'
                aria-label='販売状態'
                data={STATUS_FILTERS.map(([value, label]) => ({ value, label }))}
                value={displayed.saleStatus}
                disabled={pending}
                onChange={(value) => void search(displayed.input, value, displayed.sort, 1)}
              />
              <NativeSelect
                size='xs'
                aria-label='並び順'
                data={SORTS.map(([value, label]) => ({ value, label }))}
                value={displayed.sort}
                disabled={pending}
                onChange={(event) => void search(
                  displayed.input, displayed.saleStatus, event.target.value as MonitorCrawlResultSort, 1,
                )}
              />
            </Group>
          )}
          {displayed && (
            <>
              {displayed.results.crawlResults.length === 0 ? (
                <Paper withBorder px='sm' py='lg'>
                  <Text ta='center' size='sm' c='dimmed'>
                    該当する収集結果はありません。
                  </Text>
                </Paper>
              ) : (
                <SimpleGrid
                  component='ul'
                  cols={{ base: 2, sm: 3, lg: 4, xl: 6 }}
                  spacing='sm'
                  m={0}
                  p={0}
                  style={{ listStyle: 'none' }}
                >
                  {displayed.results.crawlResults.map((item) => (
                    <Box component='li' key={item.id} miw={0}>
                      <CrawlResultCard
                        crawlResult={item}
                        disabled={pending}
                        onExclude={exclude}
                        onExcludeSeller={excludeSeller}
                        onDelete={remove}
                      />
                    </Box>
                  ))}
                </SimpleGrid>
              )}
              <ResultPagination
                label='検索結果のページ'
                page={displayed.results.page}
                hasMore={displayed.results.hasMore}
                disabled={pending}
                onChange={(page) => void search(displayed.input, displayed.saleStatus, displayed.sort, page)}
              />
              <MonitorFormModal
                opened={creatingMonitor}
                initial={{
                  ...extractionCriteria(displayed.input),
                  name: '',
                  enabled: false,
                  newestNotificationEnabled: false,
                }}
                onClose={() => setCreatingMonitor(false)}
              />
            </>
          )}
        </Flex>
      )}
    </Stack>
  )
}
