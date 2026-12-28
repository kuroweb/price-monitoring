import { Text, type TextProps } from '@mantine/core'

import type { GetMonitorSummary } from '@/features/product-monitoring/api/types'
import { formatPercentDiff, formatYen } from '@/lib/format'

interface Props extends TextProps {
  component?: 'dd'
  summary: GetMonitorSummary | null
  kind: 'lowest' | 'average'
}

const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const

export default function MonitorPrice({ component, summary, kind, ...props }: Props) {
  const lowest = summary?.lowestPrice
  const average = summary?.recentAverageTransactionPrice
  const price = kind === 'lowest' ? lowest : average
  const emptyNote = kind === 'lowest' ? '該当する収集結果なし' : '集計データなし'

  return (
    <>
      <Text component={component ?? 'div'} fw={600} style={tabularNums} {...props}>
        {summary === null ? '取得失敗' : price != null ? formatYen(price) : '—'}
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
