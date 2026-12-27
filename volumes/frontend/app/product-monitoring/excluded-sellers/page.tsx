import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getExcludedSellers } from '@/features/product-monitoring/api/actions'
import ExcludedSellerList from '@/features/product-monitoring/components/ExcludedSellerList'
import { exclusionTabs, productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const Page = async () => {
  const response = await getExcludedSellers()
  if (!response.data) throw new Error('除外する出品者を取得できませんでした')

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <Tabs label='除外' items={exclusionTabs} variant='pills' />
      <div className='card w-full bg-base-300'>
        <div className='card-body'>
          <h1 className='card-title'>除外する出品者</h1>
          <ExcludedSellerList excludedSellers={response.data.excludedSellers} />
        </div>
      </div>
    </Layout>
  )
}

export default Page
