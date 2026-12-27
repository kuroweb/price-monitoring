'use client'

import { Paper } from '@mantine/core'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { DailyMarketPrice } from '@/features/product-monitoring/api/types'
import { formatDate, formatYen } from '@/lib/format'

// 価格と件数は単位が違うので別のグラフに分ける
const SERIES_COLOR = 'var(--mantine-primary-color-filled)'
const GRID_COLOR = 'color-mix(in oklab, var(--mantine-color-text) 12%, transparent)'
const AXIS_TICK = {
  fill: 'color-mix(in oklab, var(--mantine-color-text) 60%, transparent)',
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
    <Paper withBorder className='px-3 py-2 text-xs shadow-lg'>
      <p className='font-semibold'>{formatDate(item.date)}</p>
      <p>
        平均取引価格{' '}
        {item.averageTransactionPrice == null ? '—' : formatYen(item.averageTransactionPrice)}
      </p>
      <p>取引件数 {item.transactionCount}件</p>
    </Paper>
  )
}

export default function DailyMarketPriceChart({
  syncId,
  results,
}: {
  syncId: string
  results: DailyMarketPrice[]
}) {
  // 1年表示では1日の幅が3px ほどしかないので、点を小さくして隣の日と重なって潰れないようにする
  const dotRadius = results.length > 60 ? 2 : 3.5

  return (
    <div className='space-y-2'>
      <p className='text-sm font-semibold'>平均取引価格</p>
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
          {/* 線で結ぶと取引のない日にも相場があるように見えるので、取引のあった日の点だけを描く */}
          <Line
            dataKey='averageTransactionPrice'
            stroke='none'
            dot={{ r: dotRadius, fill: SERIES_COLOR, strokeWidth: 0 }}
            activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--mantine-color-body)' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <p className='text-sm font-semibold'>取引件数</p>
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
    </div>
  )
}
