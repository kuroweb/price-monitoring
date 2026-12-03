import type { ReactNode } from 'react'

import Link from 'next/link'

import type {
  CrawlResult,
  GetTodayOverview,
  TodayNewArrival,
  TodayPriceDrop,
} from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'
import { formatYen } from '@/lib/format'

type Props = { overview: GetTodayOverview }

// サーバーで描くので、コンテナのタイムゾーンによらず日本時間で出す
const timeFormat = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })

function MonitorHeading({ id, name, children }: { id: number; name: string; children: ReactNode }) {
  return (
    <div className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
      <h3 className='min-w-0 break-words text-lg font-semibold leading-tight'>
        <Link className='link-hover' href={`/product-monitoring/monitors/${id}`}>
          {name}
        </Link>
      </h3>
      {children}
    </div>
  )
}

function Listings({ label, items }: { label: string; items: CrawlResult[] }) {
  return (
    <ol aria-label={label} className='flex w-full snap-x gap-3 overflow-x-auto pb-2'>
      {items.map((item) => (
        <li key={item.id} className='w-40 shrink-0 snap-start sm:w-44'>
          <CrawlResultCard crawlResult={item} />
        </li>
      ))}
    </ol>
  )
}

function PriceDrop({ drop }: { drop: TodayPriceDrop }) {
  return (
    <section className='min-w-0 space-y-3' aria-label={drop.monitor.name}>
      <MonitorHeading id={drop.monitor.id} name={drop.monitor.name}>
        <p className='text-xs opacity-60'>
          {timeFormat.format(new Date(drop.droppedAt))} に値下がり
          {drop.dropCount > 1 && `（今日${drop.dropCount}回）`}
        </p>
      </MonitorHeading>
      <p className='flex flex-wrap items-baseline gap-x-2 tabular-nums'>
        <span className='text-sm line-through opacity-60'>{formatYen(drop.previousPrice)}</span>
        <span aria-hidden='true' className='opacity-60'>→</span>
        <span className='text-xl font-semibold text-success'>{formatYen(drop.price)}</span>
        <span className='text-xs opacity-60'>−{formatYen(drop.previousPrice - drop.price)}</span>
      </p>
      {drop.crawlResults.length > 0 ? (
        <Listings label={`${drop.monitor.name}の今の最安値の収集結果`} items={drop.crawlResults} />
      ) : (
        <p className='text-sm opacity-60'>今の最安値の収集結果はありません。</p>
      )}
    </section>
  )
}

function NewArrival({ arrival }: { arrival: TodayNewArrival }) {
  const rest = arrival.count - arrival.crawlResults.length
  return (
    <section className='min-w-0 space-y-3' aria-label={arrival.monitor.name}>
      <MonitorHeading id={arrival.monitor.id} name={arrival.monitor.name}>
        <p className='text-sm tabular-nums opacity-70'>新着 {arrival.count}件</p>
      </MonitorHeading>
      <Listings label={`${arrival.monitor.name}の今日の新着`} items={arrival.crawlResults} />
      {rest > 0 && (
        <p className='text-xs opacity-60'>
          ほか{rest}件は
          <Link className='link' href={`/product-monitoring/monitors/${arrival.monitor.id}`}>
            モニターの詳細
          </Link>
          で見られます。
        </p>
      )}
    </section>
  )
}

function OverviewCard({ title, note, empty, children }: { title: string; note: string; empty: string; children: ReactNode[] }) {
  return (
    <section className='card w-full bg-base-300' aria-label={title}>
      <div className='card-body'>
        <h2 className='card-title'>{title}</h2>
        <p className='text-xs opacity-60'>{note}</p>
        {children.length === 0 ? (
          <p className='pt-2'>{empty}</p>
        ) : (
          <div className='divide-y divide-base-200 pt-2 [&>section]:py-5 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0'>
            {children}
          </div>
        )}
      </div>
    </section>
  )
}

export default function TodayOverview({ overview }: Props) {
  return (
    <div className='space-y-4'>
      <OverviewCard
        title='今日の値下がり'
        note='日本時間の0時から。モニターの最安値が前回の最安値より下がったもの'
        empty='今日の値下がりはまだありません。'
      >
        {overview.priceDrops.map((drop) => <PriceDrop key={drop.monitor.id} drop={drop} />)}
      </OverviewCard>
      <OverviewCard
        title='今日の新着'
        note='日本時間の0時から。今日初めて保存された、販売中の収集結果'
        empty='今日の新着はまだありません。'
      >
        {overview.newArrivals.map((arrival) => <NewArrival key={arrival.monitor.id} arrival={arrival} />)}
      </OverviewCard>
    </div>
  )
}
