import { Anchor, Card, Divider, Flex, Group, Stack, Text, Title } from '@mantine/core'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getWatchResults } from '@/features/backmarket-monitoring/api/watchResults'
import { getWatchTargets } from '@/features/backmarket-monitoring/api/watchTargets'
import EditWatchTargetButton from '@/features/backmarket-monitoring/components/EditWatchTargetButton'
import WatchResultsTable from '@/features/backmarket-monitoring/components/WatchResultsTable'
import { backmarketMonitoringTabs } from '@/features/backmarket-monitoring/lib/tabs'

const Page = async () => {
  const [watchResultsResponse, watchTargetsResponse] = await Promise.all([
    getWatchResults(),
    getWatchTargets(),
  ])
  const watchResultSections = watchResultsResponse?.data?.watchResultSections || []
  const watchTargets = watchTargetsResponse?.data?.watchTargets || []
  if (
    [watchResultsResponse, watchTargetsResponse].some(
      (response) => response.status < 200 || response.status >= 300 || !response.data,
    )
  )
    throw new Error('収集結果を取得できませんでした')

  return (
    <Layout>
      <Tabs label='Backmarket モニタリング' items={backmarketMonitoringTabs} />
      <Card>
        <Stack gap='xs'>
          <Title order={1} size='h3'>収集結果</Title>
          <Stack gap='md' pt={24}>
            {watchResultSections.length === 0 && (
              <Text>収集結果はまだありません。「収集設定」の画面で追加してください。</Text>
            )}
            {watchResultSections.map((section, index) => {
              const target = watchTargets.find((target) => target.id === section.watchTargetId)

              return (
                <Flex key={section.watchTargetId} component='section' direction='column' gap='sm'>
                  <Group justify='space-between' gap='md' wrap='nowrap'>
                    <Title order={2} size='h4' flex={1}>
                      <Anchor href={section.sellerUrl} target='_blank' rel='noopener noreferrer' inherit>
                        {section.watchTargetName}
                      </Anchor>
                    </Title>
                    {target && <EditWatchTargetButton target={target} />}
                  </Group>
                  <WatchResultsTable watchResults={section.watchResults} />
                  {index < watchResultSections.length - 1 && <Divider mt='lg' mb='md' />}
                </Flex>
              )
            })}
          </Stack>
        </Stack>
      </Card>
    </Layout>
  )
}

export default Page
