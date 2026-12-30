import { Box, Card, Group, Stack, Title } from '@mantine/core'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getWatchTargets } from '@/features/backmarket-monitoring/api/watchTargets'
import WatchTargetAddButton from '@/features/backmarket-monitoring/components/WatchTargetAddButton'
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
      <Card>
        <Stack gap='xs'>
          <Group justify='space-between' gap='xs'>
            <Title order={1} size='h3'>収集設定</Title>
            <WatchTargetAddButton />
          </Group>
          <Box pt='md'>
            <WatchTargetsTable watchTargets={watchTargetsResponse.data.watchTargets ?? []} />
          </Box>
        </Stack>
      </Card>
    </Layout>
  )
}

export default Page
