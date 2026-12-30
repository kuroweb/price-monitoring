import { Card, Stack, Title } from '@mantine/core'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getExcludedSellers } from '@/features/product-monitoring/api/excludedSellers'
import ExcludedSellerList from '@/features/product-monitoring/components/ExcludedSellerList'
import { exclusionTabs, productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const Page = async () => {
  const response = await getExcludedSellers()
  if (!response.data) throw new Error('除外する出品者を取得できませんでした')

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <Tabs label='除外' items={exclusionTabs} variant='pills' />
      <Card>
        <Stack gap='xs'>
          <Title order={1} size='h3'>除外する出品者</Title>
          <ExcludedSellerList excludedSellers={response.data.excludedSellers} />
        </Stack>
      </Card>
    </Layout>
  )
}

export default Page
