import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getWatchTargets } from '@/features/backmarket-monitoring/api/actions'
import WatchTargetsTable from '@/features/backmarket-monitoring/components/WatchTargetsTable'
import { backmarketMonitoringTabs } from '@/features/backmarket-monitoring/lib/tabs'

const Page = async () => {
  const watchTargetsResponse = await getWatchTargets()
  if (
    watchTargetsResponse.status < 200 ||
    watchTargetsResponse.status >= 300 ||
    !watchTargetsResponse.data
  )
    throw new Error('収集設定を取得できませんでした')

  return (
    <Layout>
      <Tabs label='Backmarket モニタリング' items={backmarketMonitoringTabs} />
      <div className='grid grid-cols-1 gap-4'>
        <div className='card w-full bg-base-300'>
          <div className='card-body'>
            <h2 className='card-title'>Backmarket 収集設定の管理</h2>
            <WatchTargetsTable watchTargets={watchTargetsResponse.data.watchTargets ?? []} />
          </div>
        </div>
      </div>
    </Layout>
  )
}

export default Page
