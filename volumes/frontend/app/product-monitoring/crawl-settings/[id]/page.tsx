import Link from 'next/link'
import { notFound } from 'next/navigation'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getCrawlResults, getCrawlSetting } from '@/features/product-monitoring/api/actions'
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
      <div className='card w-full bg-base-300'>
        <div className='card-body'>
          <nav className='breadcrumbs p-0 text-sm text-base-content/65' aria-label='パンくずリスト'>
            <ul>
              <li>
                <Link href='/product-monitoring/crawl-settings'>収集設定</Link>
              </li>
              <li aria-current='page'>{settingResponse.data.name}</li>
            </ul>
          </nav>
          <h1 className='card-title break-words'>{settingResponse.data.name}</h1>
          <CrawlSettingDetail
            crawlSetting={settingResponse.data}
            crawlResults={resultsResponse.data.crawlResults ?? []}
          />
        </div>
      </div>
    </Layout>
  )
}

export default Page
