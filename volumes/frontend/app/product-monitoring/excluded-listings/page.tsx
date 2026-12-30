import { Card, Stack, Title } from '@mantine/core'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getExcludedListings } from '@/features/product-monitoring/api/excludedListings'
import ExcludedListingList from '@/features/product-monitoring/components/ExcludedListingList'
import { exclusionTabs, productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const Page = async () => {
  const response = await getExcludedListings()
  if (!response.data) throw new Error('除外した出品を取得できませんでした')

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <Tabs label='除外' items={exclusionTabs} variant='pills' />
      <Card>
        <Stack gap='xs'>
          <Title order={1} size='h3'>除外した出品</Title>
          <ExcludedListingList excludedListings={response.data.excludedListings} />
        </Stack>
      </Card>
    </Layout>
  )
}

export default Page
