import Link from 'next/link'

import type { WatchResult } from '@/features/backmarket-monitoring/api/types'

interface Props {
  watchResults: WatchResult[]
}

const WatchResultsTable = ({ watchResults }: Props) => {
  return (
    <div className='overflow-x-auto overflow-y-hidden'>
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
                <Link
                  href={result.productUrl}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='link-hover link'
                >
                  {result.name}
                </Link>
              </td>
              <td className='whitespace-normal wrap-break-word'>{result.description ?? '-'}</td>
              <td>{result.grade ?? '-'}</td>
              <td className='whitespace-nowrap'>¥{result.price.toLocaleString('ja-JP')}</td>
              <td>{result.stock}</td>
              <td className='whitespace-nowrap'>
                {new Date(result.crawledAt).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default WatchResultsTable
