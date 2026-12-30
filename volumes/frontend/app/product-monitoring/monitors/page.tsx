import { Card } from '@mantine/core'
import { cookies } from 'next/headers'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import AuthenticationError from '@/features/auth/components/AuthenticationError'
import {
  getMonitorCrawlResults,
  getMonitorSummary,
  getMonitors,
} from '@/features/product-monitoring/api/monitors'
import MonitorList from '@/features/product-monitoring/components/MonitorList'
import { MONITOR_VIEW_COOKIE, parseMonitorView } from '@/features/product-monitoring/lib/monitorView'
import { productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const Page = async ({
  searchParams,
}: {
  searchParams?: Promise<{ auth_error?: string | string[] }>
} = {}) => {
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const initialView = parseMonitorView((await cookies()).get(MONITOR_VIEW_COOKIE)?.value)
  const response = await getMonitors()
  if (!response.data) throw new Error('モニターを取得できませんでした')

  const sections = await Promise.all(
    response.data.monitors.map(async (monitor) => {
      const [crawlResults, summary] = await Promise.all([
        getMonitorCrawlResults(monitor.id).catch(() => null),
        getMonitorSummary(monitor.id).catch(() => null),
      ])
      return {
        monitor,
        crawlResults: crawlResults?.data ? crawlResults.data.crawlResults : null,
        summary: summary?.data ?? null,
      }
    }),
  )

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      {resolvedSearchParams.auth_error === '1' && <AuthenticationError />}
      <Card>
        <MonitorList sections={sections} initialView={initialView} />
      </Card>
    </Layout>
  )
}

export default Page
