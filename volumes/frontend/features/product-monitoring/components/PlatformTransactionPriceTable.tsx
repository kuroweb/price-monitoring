import { Paper, Table, TableScrollContainer } from '@mantine/core'

import type { CrawlResult } from '@/features/product-monitoring/api/types'
import { platformName } from '@/features/product-monitoring/lib/platform'
import { summarizeTransactionsByPlatform } from '@/features/product-monitoring/lib/transactionPrice'
import { formatYen } from '@/lib/format'

const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const

export default function PlatformTransactionPriceTable({ transactions }: { transactions: CrawlResult[] }) {
  return (
    <Paper withBorder>
      <TableScrollContainer minWidth={480} type='native'>
        <Table aria-label='サイト別の相場'>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>サイト</Table.Th>
              <Table.Th ta='right'>中央値</Table.Th>
              <Table.Th ta='right'>平均</Table.Th>
              <Table.Th ta='right'>最安</Table.Th>
              <Table.Th ta='right'>最高</Table.Th>
              <Table.Th ta='right'>取引件数</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {summarizeTransactionsByPlatform(transactions).map((item) => (
              <Table.Tr key={item.platform}>
                <Table.Td>{platformName(item.platform)}</Table.Td>
                <Table.Td ta='right' style={tabularNums}>{formatYen(item.median)}</Table.Td>
                <Table.Td ta='right' style={tabularNums}>{formatYen(item.average)}</Table.Td>
                <Table.Td ta='right' style={tabularNums}>{formatYen(item.lowest)}</Table.Td>
                <Table.Td ta='right' style={tabularNums}>{formatYen(item.highest)}</Table.Td>
                <Table.Td ta='right' style={tabularNums}>{item.count}件</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableScrollContainer>
    </Paper>
  )
}
