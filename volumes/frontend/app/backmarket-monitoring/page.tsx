import Link from 'next/link'

import Layout from '@/components/layouts/Layout'
import { getWatchResults, getWatchTargets } from '@/features/backmarket-monitoring/api/actions'
import EditWatchTargetButton from '@/features/backmarket-monitoring/components/EditWatchTargetButton'
import WatchResultsTable from '@/features/backmarket-monitoring/components/WatchResultsTable'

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
    throw new Error('Backmarket情報を取得できませんでした')

  return (
    <Layout>
      <div className='grid grid-cols-1 gap-4'>
        <div className='card w-full bg-base-300'>
          <div className='card-body'>
            <h2 className='card-title'>Backmarket 取得結果</h2>
            <div className='space-y-4 pt-6'>
              {watchResultSections.length === 0 && (
                <p>取得結果はまだありません。「監視対象」の画面で追加してください。</p>
              )}
              {watchResultSections.map((section, index) => {
                const target = watchTargets.find((target) => target.id === section.watchTargetId)

                return (
                  <section key={section.watchTargetId} className='space-y-3'>
                    <div className='flex items-center justify-between gap-4'>
                      <h3 className='text-lg font-semibold leading-tight'>
                        <Link
                          href={section.sellerUrl}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='link-hover link'
                        >
                          {section.watchTargetName}
                        </Link>
                      </h3>
                      {target && <EditWatchTargetButton target={target} />}
                    </div>
                    <WatchResultsTable watchResults={section.watchResults} />
                    {index < watchResultSections.length - 1 && <div className='divider py-4' />}
                  </section>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}

export default Page
