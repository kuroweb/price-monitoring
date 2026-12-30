import { Fragment } from 'react'

import { Card, Divider, Group, Stack, Title } from '@mantine/core'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getCrawlResults } from '@/features/product-monitoring/api/crawlResults'
import { getCrawlSettings } from '@/features/product-monitoring/api/crawlSettings'
import CrawlSettingAddButton from '@/features/product-monitoring/components/CrawlSettingAddButton'
import CrawlSettingSection from '@/features/product-monitoring/components/CrawlSettingSection'
import { productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'

const Page = async () => {
  const [settingsResponse, resultsResponse] = await Promise.all([
    getCrawlSettings(),
    getCrawlResults(),
  ])
  if (!settingsResponse.data || !resultsResponse.data)
    throw new Error('収集結果を取得できませんでした')

  const crawlSettings = settingsResponse.data.crawlSettings ?? []
  const crawlResults = resultsResponse.data.crawlResults ?? []

  return (
    <Layout>
      <Tabs label='商品モニタリング' items={productMonitoringTabs} />
      <Card>
        <Group justify='space-between' gap='xs'>
          <Title order={1} size='h3'>収集設定</Title>
          <CrawlSettingAddButton />
        </Group>
        <Stack gap='lg' pt='md'>
          {crawlSettings.length === 0 && (
            <div>
              収集設定はまだありません。
              <CrawlSettingAddButton inline />
              してください。
            </div>
          )}
          {crawlSettings.map((setting, index) => (
            <Fragment key={setting.id}>
              {index > 0 && <Divider />}
              <CrawlSettingSection
                crawlSetting={setting}
                crawlResults={crawlResults.filter(
                  (result) => result.crawlSettingId === setting.id,
                )}
              />
            </Fragment>
          ))}
        </Stack>
      </Card>
    </Layout>
  )
}

export default Page
