'use client'

import { Box, Group, Paper, Stack, Text } from '@mantine/core'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { DailyMarketPrice } from '@/features/product-monitoring/api/types'
import { formatPrice } from '@/features/product-monitoring/lib/transactionPrice'
import { formatDate, formatYen } from '@/lib/format'

// 価格と件数は単位が違うので別のグラフに分ける
const SERIES_COLOR = 'var(--mantine-primary-color-filled)'
const LOWEST_PRICE_COLOR = 'var(--mantine-color-text)'
const AVERAGE_COLOR = 'var(--mantine-color-dimmed)'
const RANGE_OPACITY = 0.4
const GRID_COLOR = 'color-mix(in oklab, var(--mantine-color-text) 12%, transparent)'
const AXIS_TICK = {
  fill: 'var(--mantine-color-dimmed)',
  fontSize: 12,
}

const compactYen = (value: number) =>
  value >= 10000 ? `${(value / 10000).toFixed(value % 10000 === 0 ? 0 : 1)}万` : `${value}`

const priceRange = ({ lowestTransactionPrice, highestTransactionPrice }: DailyMarketPrice) =>
  lowestTransactionPrice == null || highestTransactionPrice == null
    ? null
    : [lowestTransactionPrice, highestTransactionPrice]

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
      <Text size='xs'>中央値 {formatPrice(item.medianTransactionPrice)}</Text>
      <Text size='xs'>平均 {formatPrice(item.averageTransactionPrice)}</Text>
      <Text size='xs'>最安 {formatPrice(item.lowestTransactionPrice)}</Text>
      <Text size='xs'>最高 {formatPrice(item.highestTransactionPrice)}</Text>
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
        <Text size='sm' fw={600}>取引価格</Text>
        <Group gap='xs'>
          <Group gap={6} wrap='nowrap'>
            <Box w={8} h={8} bg={SERIES_COLOR} style={{ borderRadius: '50%' }} />
            <Text size='xs'>中央値</Text>
          </Group>
          <Group gap={6} wrap='nowrap'>
            <Box w={8} h={8} style={{ border: `1.5px solid ${AVERAGE_COLOR}`, borderRadius: '50%' }} />
            <Text size='xs'>平均</Text>
          </Group>
          <Group gap={6} wrap='nowrap'>
            <Box w={6} h={14} bg={SERIES_COLOR} opacity={RANGE_OPACITY} style={{ borderRadius: 2 }} />
            <Text size='xs'>最安〜最高</Text>
          </Group>
          {lowestPrice != null && (
            <Group gap={6} wrap='nowrap'>
              <Box w={20} style={{ borderTop: `2px dashed ${LOWEST_PRICE_COLOR}` }} />
              <Text size='xs'>販売中の最安値 {formatYen(lowestPrice)}</Text>
            </Group>
          )}
        </Group>
      </Group>
      <ResponsiveContainer width='100%' height={220}>
        <ComposedChart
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
          <Bar
            dataKey={priceRange}
            fill={SERIES_COLOR}
            fillOpacity={RANGE_OPACITY}
            maxBarSize={6}
            radius={2}
            isAnimationActive={false}
          />
          {/* 線で結ぶと取引のない日にも相場があるように見えるので、取引のあった日の点だけを描く */}
          {/* 取引が1件の日は中央値と平均が同じなので、枠線まで中央値の点に隠れる大きさにする */}
          <Line
            dataKey='averageTransactionPrice'
            stroke='none'
            dot={{ r: dotRadius - 0.75, fill: 'var(--surface-color)', stroke: AVERAGE_COLOR, strokeWidth: 1.5 }}
            activeDot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey='medianTransactionPrice'
            stroke='none'
            dot={{ r: dotRadius, fill: SERIES_COLOR, strokeWidth: 0 }}
            activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface-color)' }}
            isAnimationActive={false}
          />
        </ComposedChart>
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
