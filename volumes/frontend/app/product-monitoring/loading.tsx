import Layout from '@/components/layouts/Layout'
import PageLoading from '@/components/ui/PageLoading'
import Tabs from '@/components/ui/Tabs'
import { productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

export default function Loading() {
  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <PageLoading />
    </Layout>
  )
}
