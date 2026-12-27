import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getExcludedListings } from '@/features/product-monitoring/api/actions'
import ExcludedListingList from '@/features/product-monitoring/components/ExcludedListingList'
import { exclusionTabs, productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const Page = async () => {
  const response = await getExcludedListings()
  if (!response.data) throw new Error('除外した出品を取得できませんでした')

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <Tabs label='除外' items={exclusionTabs} variant='pills' />
      <div className='card w-full bg-base-300'>
        <div className='card-body'>
          <h1 className='card-title'>除外した出品</h1>
          <ExcludedListingList excludedListings={response.data.excludedListings} />
        </div>
      </div>
    </Layout>
  )
}

export default Page
