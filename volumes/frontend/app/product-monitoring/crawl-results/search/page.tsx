import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import CrawlResultSearch from '@/features/product-monitoring/components/CrawlResultSearch'
import { productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

export default function Page() {
  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <div className='card w-full bg-base-300'>
        <div className='card-body'>
          <CrawlResultSearch />
        </div>
      </div>
    </Layout>
  )
}
