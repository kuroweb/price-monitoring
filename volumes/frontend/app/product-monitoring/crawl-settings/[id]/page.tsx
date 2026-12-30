import { Card } from '@mantine/core'
import { notFound } from 'next/navigation'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getCrawlResults } from '@/features/product-monitoring/api/crawlResults'
import { getCrawlSetting } from '@/features/product-monitoring/api/crawlSettings'
import CrawlSettingDetail from '@/features/product-monitoring/components/CrawlSettingDetail'
import { productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const id = Number((await params).id)
  if (!Number.isSafeInteger(id)) notFound()

  const [settingResponse, resultsResponse] = await Promise.all([
    getCrawlSetting(id),
    getCrawlResults({ crawlSettingId: id }),
  ])
  if (settingResponse.status === 404) notFound()
  if (!settingResponse.data || !resultsResponse.data)
    throw new Error('収集結果を取得できませんでした')

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <Card>
        <CrawlSettingDetail
          crawlSetting={settingResponse.data}
          crawlResults={resultsResponse.data.crawlResults ?? []}
        />
      </Card>
    </Layout>
  )
}

export default Page
