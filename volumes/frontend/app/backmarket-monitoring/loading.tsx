import Layout from '@/components/layouts/Layout'
import PageLoading from '@/components/ui/PageLoading'
import Tabs from '@/components/ui/Tabs'
import { backmarketMonitoringTabs } from '@/features/backmarket-monitoring/lib/tabs'

export default function Loading() {
  return (
    <Layout>
      <Tabs label='Backmarket モニタリング' items={backmarketMonitoringTabs} />
      <PageLoading />
    </Layout>
  )
}
