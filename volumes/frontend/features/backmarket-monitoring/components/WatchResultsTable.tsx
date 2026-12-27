import { Anchor, Card, Table, TableTbody, TableTd, TableTh, TableThead, TableTr } from '@mantine/core'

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
  <Anchor href={result.productUrl} target='_blank' rel='noopener noreferrer' inherit>
    {result.name}
  </Anchor>
)

const WatchResultsTable = ({ watchResults }: Props) => {
  return (
    <>
      {/* スマホ幅では6列の表が横スクロールになり価格・在庫が隠れるので、行ごとのカードで出す */}
      <ul className='space-y-2 md:hidden'>
        {watchResults.map((result) => (
          <Card key={result.listingId} component='li' withBorder shadow='md' padding='sm'>
            <div className='flex flex-col gap-1'>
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
          </Card>
        ))}
      </ul>
      <div className='hidden overflow-x-auto overflow-y-hidden md:block'>
        <Table miw={980}>
          <TableThead>
            <TableTr>
              <TableTh>商品名</TableTh>
              <TableTh>構成</TableTh>
              <TableTh>グレード</TableTh>
              <TableTh>価格</TableTh>
              <TableTh>在庫</TableTh>
              <TableTh>取得日時</TableTh>
            </TableTr>
          </TableThead>
          <TableTbody>
            {watchResults.map((result) => (
              <TableTr key={result.listingId}>
                <TableTd className='whitespace-normal wrap-break-word'>
                  <ProductLink result={result} />
                </TableTd>
                <TableTd className='whitespace-normal wrap-break-word'>{result.description ?? '—'}</TableTd>
                <TableTd>{result.grade ?? '—'}</TableTd>
                <TableTd className='whitespace-nowrap'>{formatPrice(result.price)}</TableTd>
                <TableTd>{result.stock}</TableTd>
                <TableTd className='whitespace-nowrap'>{formatCrawledAt(result.crawledAt)}</TableTd>
              </TableTr>
            ))}
          </TableTbody>
        </Table>
      </div>
    </>
  )
}

export default WatchResultsTable
