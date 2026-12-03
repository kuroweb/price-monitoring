import type { CrawlStatus } from '@/features/product-monitoring/api/types'
import { platformName } from '@/features/product-monitoring/lib/platform'

// サーバーとブラウザで表示がずれないよう、タイムゾーンを固定する
const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const statusBadge = (status: CrawlStatus) => {
  if (status.stalled) return ['badge-error', '長く成功していません']
  if (status.failing) return ['badge-warning', '失敗中']
  if (status.lastSucceededAt) return ['badge-success', '成功']
  return ['badge-ghost', '未取得']
}

interface Props {
  crawlStatuses: CrawlStatus[]
  // 一覧では失敗中のエラーだけを出し、詳細では成功したあとも前回のエラーを出す
  showPastErrors?: boolean
}

export default function CrawlStatusList({ crawlStatuses, showPastErrors = false }: Props) {
  if (crawlStatuses.length === 0)
    return <p className='text-sm opacity-70'>まだ取得していません。</p>

  return (
    <ul className='space-y-1 text-sm' aria-label='取得の状況'>
      {crawlStatuses.map((status) => {
        const [badgeClass, label] = statusBadge(status)
        const failedAt = status.failing || showPastErrors ? status.lastFailedAt : null
        return (
          <li key={status.platform} className='flex flex-wrap items-baseline gap-x-2 gap-y-1'>
            <span className={`badge badge-sm ${badgeClass}`}>{label}</span>
            <span className='font-medium'>{platformName(status.platform)}</span>
            <span className='opacity-70'>
              最終成功 {status.lastSucceededAt ? formatDateTime(status.lastSucceededAt) : 'なし'}
            </span>
            {failedAt && (
              <span className={`w-full min-w-0 wrap-break-word ${status.failing ? 'text-error' : 'opacity-70'}`}>
                {status.failing ? '直近のエラー' : '前回のエラー'} {formatDateTime(failedAt)}{' '}
                {status.lastError}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
