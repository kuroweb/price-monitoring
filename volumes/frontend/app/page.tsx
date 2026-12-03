import Layout from '@/components/layouts/Layout'
import { getTodayOverview } from '@/features/product-monitoring/api/actions'
import TodayOverview from '@/features/product-monitoring/components/TodayOverview'

const Page = async () => {
  const response = await getTodayOverview()
  if (!response.data) throw new Error('今日の値下がりと新着を取得できませんでした')

  return (
    <Layout>
      <TodayOverview overview={response.data} />
    </Layout>
  )
}

export default Page
