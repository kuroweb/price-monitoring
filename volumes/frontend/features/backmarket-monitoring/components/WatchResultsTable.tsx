import { Anchor, Card, Flex, Group, Stack, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableThead, TableTr, Text } from '@mantine/core'

import type { WatchResult } from '@/features/backmarket-monitoring/api/types'

interface Props {
  watchResults: WatchResult[]
}

const breakWord = { overflowWrap: 'break-word' } as const
const noWrap = { whiteSpace: 'nowrap' } as const
const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const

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
      <Flex component='ul' direction='column' gap='xs' hiddenFrom='md' m={0} p={0} style={{ listStyle: 'none' }}>
        {watchResults.map((result) => (
          <Card key={result.listingId} component='li' withBorder shadow='md' padding='sm'>
            <Stack gap={4}>
              <Text size='sm' fw={600} style={breakWord}>
                <ProductLink result={result} />
              </Text>
              <Text size='xs' c='dimmed' style={breakWord}>{result.description ?? '—'}</Text>
              <Group justify='space-between' align='baseline' gap='sm' wrap='nowrap'>
                <Text size='lg' fw={700} style={tabularNums}>{formatPrice(result.price)}</Text>
                <Group gap='sm' wrap='nowrap'>
                  <Text size='sm'>{result.grade ?? '—'}</Text>
                  {/* 数字だけでは何の値か分からないので、表の見出しと同じ語を前に付ける */}
                  <Text size='sm'>在庫 {result.stock}</Text>
                </Group>
              </Group>
              <Text size='xs' c='dimmed'>{formatCrawledAt(result.crawledAt)}</Text>
            </Stack>
          </Card>
        ))}
      </Flex>
      <TableScrollContainer minWidth={980} type='native' visibleFrom='md'>
        <Table>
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
                <TableTd style={breakWord}>
                  <ProductLink result={result} />
                </TableTd>
                <TableTd style={breakWord}>{result.description ?? '—'}</TableTd>
                <TableTd>{result.grade ?? '—'}</TableTd>
                <TableTd style={noWrap}>{formatPrice(result.price)}</TableTd>
                <TableTd>{result.stock}</TableTd>
                <TableTd style={noWrap}>{formatCrawledAt(result.crawledAt)}</TableTd>
              </TableTr>
            ))}
          </TableTbody>
        </Table>
      </TableScrollContainer>
    </>
  )
}

export default WatchResultsTable
