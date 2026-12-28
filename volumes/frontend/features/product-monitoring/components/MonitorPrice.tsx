import { Anchor, Text, type TextProps } from '@mantine/core'
import Link from 'next/link'

import type { GetMonitorSummary } from '@/features/product-monitoring/api/types'
import { formatPercentDiff, formatYen } from '@/lib/format'

import classes from './MonitorPrice.module.css'

interface Props extends TextProps {
  component?: 'dd'
  monitorId?: number
  summary: GetMonitorSummary | null
  kind: 'lowest' | 'average'
}

const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const

export default function MonitorPrice({ component, monitorId, summary, kind, ...props }: Props) {
  const lowest = summary?.lowestPrice
  const average = summary?.recentAverageTransactionPrice
  const price = kind === 'lowest' ? lowest : average
  const emptyNote = kind === 'lowest' ? '該当する収集結果なし' : '集計データなし'
  const priceText = price != null ? formatYen(price) : '—'

  return (
    <>
      <Text component={component ?? 'div'} fw={600} className={classes.price} style={tabularNums} {...props}>
        {summary === null ? '取得失敗' : kind === 'lowest' && lowest != null && monitorId != null ? (
          <Anchor component={Link} inherit href={`/product-monitoring/monitors/${monitorId}?sale_status=on_sale&sort=price_asc`}>
            {priceText}
          </Anchor>
        ) : priceText}
        {kind === 'lowest' && lowest != null && average != null && (
          <>
            {' '}
            <Text span size='xs' fw={600} textWrap='nowrap'>{formatPercentDiff(lowest, average)}</Text>
          </>
        )}
      </Text>
      {price == null && (
        <Text size='xs' c='dimmed' mt={4}>{summary === null ? '再読み込みしてください' : emptyNote}</Text>
      )}
    </>
  )
}
