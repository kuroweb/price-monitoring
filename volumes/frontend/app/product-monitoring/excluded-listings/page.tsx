import Layout from '@/components/layouts/Layout'
import { getExcludedListings } from '@/features/product-monitoring/api/actions'
import ExcludedListingList from '@/features/product-monitoring/components/ExcludedListingList'

const Page = async () => {
  const response = await getExcludedListings()
  if (!response.data) throw new Error('除外した出品を取得できませんでした')

  return (
    <Layout>
      <div className='card w-full bg-base-300'>
        <div className='card-body'>
          <h2 className='card-title'>除外した出品</h2>
          <ExcludedListingList excludedListings={response.data.excludedListings} />
        </div>
      </div>
    </Layout>
  )
}

export default Page
