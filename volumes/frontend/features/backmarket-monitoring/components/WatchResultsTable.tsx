import Link from 'next/link'

import type { WatchResult } from '@/features/backmarket-monitoring/api/types'

interface Props {
  watchResults: WatchResult[]
}

const formatPrice = (price: number) => `¥${price.toLocaleString('ja-JP')}`

const formatCrawledAt = (crawledAt: string) =>
  new Date(crawledAt).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const ProductLink = ({ result }: { result: WatchResult }) => (
  <Link href={result.productUrl} target='_blank' rel='noopener noreferrer' className='link-hover link'>
    {result.name}
  </Link>
)

const WatchResultsTable = ({ watchResults }: Props) => {
  return (
    <>
      {/* スマホ幅では6列の表が横スクロールになり価格・在庫が隠れるので、行ごとのカードで出す */}
      <ul className='space-y-2 md:hidden'>
        {watchResults.map((result) => (
          <li key={result.listingId} className='card bg-base-100 shadow-md'>
            <div className='flex flex-col gap-1 p-3'>
              <p className='text-sm font-semibold wrap-break-word'>
                <ProductLink result={result} />
              </p>
              <p className='text-xs wrap-break-word opacity-70'>{result.description ?? '—'}</p>
              <div className='flex items-baseline justify-between gap-3'>
                <p className='text-lg font-bold tabular-nums'>{formatPrice(result.price)}</p>
                <p className='flex gap-3 text-sm'>
                  <span>{result.grade ?? '—'}</span>
                  {/* 数字だけでは何の値か分からないので、表の見出しと同じ語を前に付ける */}
                  <span>在庫 {result.stock}</span>
                </p>
              </div>
              <p className='text-xs opacity-60'>{formatCrawledAt(result.crawledAt)}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className='hidden overflow-x-auto overflow-y-hidden md:block'>
        <table className='table min-w-[980px]'>
          <thead>
            <tr>
              <th>商品名</th>
              <th>構成</th>
              <th>グレード</th>
              <th>価格</th>
              <th>在庫</th>
              <th>取得日時</th>
            </tr>
          </thead>
          <tbody>
            {watchResults.map((result) => (
              <tr key={result.listingId}>
                <td className='whitespace-normal wrap-break-word'>
                  <ProductLink result={result} />
                </td>
                <td className='whitespace-normal wrap-break-word'>{result.description ?? '—'}</td>
                <td>{result.grade ?? '—'}</td>
                <td className='whitespace-nowrap'>{formatPrice(result.price)}</td>
                <td>{result.stock}</td>
                <td className='whitespace-nowrap'>{formatCrawledAt(result.crawledAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default WatchResultsTable
