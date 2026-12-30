import { Card } from '@mantine/core'
import { notFound } from 'next/navigation'
import { createLoader, type SearchParams } from 'nuqs/server'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getDailyMarketPrices } from '@/features/product-monitoring/api/dailyMarketPrices'
import {
  getMonitorTransactions,
  getMonitorCrawlResults,
  getMonitorSummary,
  getMonitors,
} from '@/features/product-monitoring/api/monitors'
import MonitorDetail from '@/features/product-monitoring/components/MonitorDetail'
import { AGGREGATION_DAYS } from '@/features/product-monitoring/lib/aggregation'
import { crawlResultListParsers } from '@/features/product-monitoring/lib/crawlResultListParsers'
import { productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const loadCrawlResultListQuery = createLoader(crawlResultListParsers)

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<SearchParams>
}

const Page = async ({ params, searchParams }: Props) => {
  const rawId = (await params).id
  const id = Number(rawId)
  if (!/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(id)) notFound()
  const query = await loadCrawlResultListQuery(searchParams)

  const [settingsResponse, summaryResponse, resultsResponse, aggregationResponse] = await Promise.all([
    getMonitors(),
    getMonitorSummary(id).catch(() => null),
    getMonitorCrawlResults(id, { saleStatus: query.sale_status, sort: query.sort, page: query.page }).catch(() => null),
    getDailyMarketPrices().catch(() => null),
  ])
  if (!settingsResponse.data) throw new Error('モニターを取得できませんでした')
  const monitor = settingsResponse.data.monitors.find((item) => item.id === id)
  if (!monitor) notFound()

  const allDaily = aggregationResponse?.data
    ? aggregationResponse.data.dailyMarketPrices.filter((item) => item.monitorId === id)
    : null
  const latestDate = allDaily?.at(-1)?.date
  const firstDate = latestDate ? new Date(`${latestDate}T00:00:00Z`) : null
  firstDate?.setUTCDate(firstDate.getUTCDate() - (AGGREGATION_DAYS - 1))
  const dailyMarketPrices = allDaily?.filter((item) => item.date >= firstDate!.toISOString().slice(0, 10)) ?? null
  const transactions = dailyMarketPrices?.length
    ? await getMonitorTransactions(id, {
        startDate: dailyMarketPrices[0].date,
        endDate: dailyMarketPrices[dailyMarketPrices.length - 1].date,
      }).catch(() => null)
    : null

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <Card>
        <MonitorDetail
          monitor={monitor}
          query={query}
          summary={summaryResponse?.data ?? null}
          crawlResults={resultsResponse?.data?.crawlResults ?? null}
          hasMore={resultsResponse?.data?.hasMore ?? false}
          dailyMarketPrices={dailyMarketPrices}
          transactions={dailyMarketPrices?.length ? (transactions?.data?.transactions ?? null) : []}
          discordConfigured={settingsResponse.data.discordConfigured}
        />
      </Card>
    </Layout>
  )
}

export default Page
