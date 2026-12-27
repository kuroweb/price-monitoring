import { Anchor, Card, Divider, Stack, Title } from '@mantine/core'

import Layout from '@/components/layouts/Layout'
import Tabs from '@/components/ui/Tabs'
import { getWatchResults, getWatchTargets } from '@/features/backmarket-monitoring/api/actions'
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
          <div className='space-y-4 pt-6'>
            {watchResultSections.length === 0 && (
              <p>収集結果はまだありません。「収集設定」の画面で追加してください。</p>
            )}
            {watchResultSections.map((section, index) => {
              const target = watchTargets.find((target) => target.id === section.watchTargetId)

              return (
                <section key={section.watchTargetId} className='space-y-3'>
                  <div className='flex items-center justify-between gap-4'>
                    <Title order={2} size='h4' flex={1}>
                      <Anchor href={section.sellerUrl} target='_blank' rel='noopener noreferrer' inherit>
                        {section.watchTargetName}
                      </Anchor>
                    </Title>
                    {target && <EditWatchTargetButton target={target} />}
                  </div>
                  <WatchResultsTable watchResults={section.watchResults} />
                  {index < watchResultSections.length - 1 && <Divider my='xl' />}
                </section>
              )
            })}
          </div>
        </Stack>
      </Card>
    </Layout>
  )
}

export default Page
