'use client'

import { Box, Group, Paper, Stack, Text } from '@mantine/core'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { DailyMarketPrice } from '@/features/product-monitoring/api/types'
import { formatDate, formatYen } from '@/lib/format'

// 価格と件数は単位が違うので別のグラフに分ける
const SERIES_COLOR = 'var(--mantine-primary-color-filled)'
const LOWEST_PRICE_COLOR = 'var(--mantine-color-text)'
const GRID_COLOR = 'color-mix(in oklab, var(--mantine-color-text) 12%, transparent)'
const AXIS_TICK = {
  fill: 'var(--mantine-color-dimmed)',
  fontSize: 12,
}

const compactYen = (value: number) =>
  value >= 10000 ? `${(value / 10000).toFixed(value % 10000 === 0 ? 0 : 1)}万` : `${value}`

type TooltipProps = {
  active?: boolean
  payload?: { payload: DailyMarketPrice }[]
}

const ChartTooltip = ({ active, payload }: TooltipProps) => {
  const item = payload?.[0]?.payload
  if (!active || !item) return null

  return (
    <Paper withBorder px='sm' py='xs' shadow='lg'>
      <Text size='xs' fw={600}>{formatDate(item.date)}</Text>
      <Text size='xs'>
        平均取引価格{' '}
        {item.averageTransactionPrice == null ? '—' : formatYen(item.averageTransactionPrice)}
      </Text>
      <Text size='xs'>取引件数 {item.transactionCount}件</Text>
    </Paper>
  )
}

export default function DailyMarketPriceChart({
  syncId,
  results,
  lowestPrice,
}: {
  syncId: string
  results: DailyMarketPrice[]
  lowestPrice: number | null
}) {
  // 1年表示では1日の幅が3px ほどしかないので、点を小さくして隣の日と重なって潰れないようにする
  const dotRadius = results.length > 60 ? 2 : 3.5

  return (
    <Stack gap='xs'>
      <Group justify='space-between' gap={4}>
        <Text size='sm' fw={600}>平均取引価格</Text>
        {lowestPrice != null && (
          <Group gap={6} wrap='nowrap'>
            <Box w={20} style={{ borderTop: `2px dashed ${LOWEST_PRICE_COLOR}` }} />
            <Text size='xs'>販売中の最安値 {formatYen(lowestPrice)}</Text>
          </Group>
        )}
      </Group>
      <ResponsiveContainer width='100%' height={220}>
        <LineChart
          data={results}
          syncId={syncId}
          margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
        >
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis
            dataKey='date'
            tickFormatter={formatDate}
            scale='band'
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_COLOR }}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={compactYen}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={48}
            domain={['auto', 'auto']}
          />
          {/* 取引のない日も、値がないことをツールチップで示す */}
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: GRID_COLOR }} filterNull={false} />
          {lowestPrice != null && (
            <ReferenceLine
              y={lowestPrice}
              ifOverflow='extendDomain'
              stroke={LOWEST_PRICE_COLOR}
              strokeWidth={2}
              strokeDasharray='6 4'
            />
          )}
          {/* 線で結ぶと取引のない日にも相場があるように見えるので、取引のあった日の点だけを描く */}
          <Line
            dataKey='averageTransactionPrice'
            stroke='none'
            dot={{ r: dotRadius, fill: SERIES_COLOR, strokeWidth: 0 }}
            activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface-color)' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <Text size='sm' fw={600}>取引件数</Text>
      <ResponsiveContainer width='100%' height={120}>
        <BarChart data={results} syncId={syncId} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis
            dataKey='date'
            tickFormatter={formatDate}
            scale='band'
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_COLOR }}
            minTickGap={24}
          />
          <YAxis
            allowDecimals={false}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            content={() => null}
            cursor={{ fill: 'color-mix(in oklab, var(--mantine-color-text) 6%, transparent)' }}
          />
          <Bar
            dataKey='transactionCount'
            fill={SERIES_COLOR}
            fillOpacity={0.7}
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </Stack>
  )
}
