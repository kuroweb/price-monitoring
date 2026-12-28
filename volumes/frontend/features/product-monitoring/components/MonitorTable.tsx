import { Anchor, Table } from '@mantine/core'
import Link from 'next/link'

import type { GetMonitorSummary, Monitor } from '@/features/product-monitoring/api/types'

import MonitorMenu from './MonitorMenu'
import MonitorPrice from './MonitorPrice'
import classes from './MonitorTable.module.css'

type Props = { sections: { monitor: Monitor; summary: GetMonitorSummary | null }[] }

export default function MonitorTable({ sections }: Props) {
  return (
    <Table layout='fixed' className={classes.table}>
      <Table.Thead>
        <Table.Tr className={classes.row}>
          <Table.Th className={classes.name}>モニター</Table.Th>
          <Table.Th className={classes.lowest}>販売中の最安値</Table.Th>
          <Table.Th>直近30日の平均取引価格</Table.Th>
          <Table.Th className={classes.menu}>操作</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {sections.map(({ monitor, summary }) => (
          <Table.Tr key={monitor.id} className={classes.row}>
            <Table.Td className={classes.name}>
              <Anchor component={Link} href={`/product-monitoring/monitors/${monitor.id}`} display='block' fw={600} truncate>
                {monitor.name}
              </Anchor>
            </Table.Td>
            <Table.Td>
              <MonitorPrice monitorId={monitor.id} summary={summary} kind='lowest' />
            </Table.Td>
            <Table.Td>
              <MonitorPrice monitorId={monitor.id} summary={summary} kind='average' />
            </Table.Td>
            <Table.Td className={classes.menu}>
              <MonitorMenu monitor={monitor} />
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}
