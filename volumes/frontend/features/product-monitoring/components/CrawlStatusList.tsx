import { Badge, Text } from '@mantine/core'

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
  if (status.stalled) return ['red', '長く成功していません']
  if (status.failing) return ['yellow', '失敗中']
  if (status.lastSucceededAt) return ['green', '成功']
  return ['gray', '未取得']
}

interface Props {
  crawlStatuses: CrawlStatus[]
  // 一覧では失敗中のときだけ最後の失敗の日時を出し、詳細では成功したあとも出す
  showPastFailures?: boolean
}

export default function CrawlStatusList({ crawlStatuses, showPastFailures = false }: Props) {
  if (crawlStatuses.length === 0)
    return <Text size='sm' c='dimmed'>まだ取得していません。</Text>

  return (
    <ul className='space-y-1 text-sm' aria-label='取得の状況'>
      {crawlStatuses.map((status) => {
        const [color, label] = statusBadge(status)
        const failedAt = status.failing || showPastFailures ? status.lastFailedAt : null
        return (
          <li key={status.platform} className='flex flex-wrap items-baseline gap-x-2 gap-y-1'>
            <Badge size='sm' color={color}>{label}</Badge>
            <span className='font-medium'>{platformName(status.platform)}</span>
            <Text span inherit c='dimmed'>
              最終成功 {status.lastSucceededAt ? formatDateTime(status.lastSucceededAt) : 'なし'}
            </Text>
            {failedAt && (
              <Text span inherit c={status.failing ? 'red' : 'dimmed'}>
                {status.failing ? '最後の失敗' : '前回の失敗'} {formatDateTime(failedAt)}
              </Text>
            )}
          </li>
        )
      })}
    </ul>
  )
}
