'use client'

import { Fragment, useRef, useState } from 'react'

import { Anchor, Box, Button, Divider, Flex, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import SettingRowMenu from '@/components/ui/SettingRowMenu'
import { destroyMonitor } from '@/features/product-monitoring/api/actions'
import type { CrawlResult, GetMonitorSummary, Monitor, MonitorInput } from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'
import MonitorFormModal from '@/features/product-monitoring/components/MonitorFormModal'
import { useCrawlResultActions } from '@/features/product-monitoring/hooks/useCrawlResultActions'
import { formatPercentDiff, formatYen } from '@/lib/format'

import classes from './MonitorList.module.css'

type Section = { monitor: Monitor; crawlResults: CrawlResult[] | null; summary: GetMonitorSummary | null }
type Props = { sections: Section[] }
const COPY_SUFFIX = '（コピー）'
const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const
const breakWord = { overflowWrap: 'break-word' } as const

function WatchSection({ monitor, crawlResults, summary }: Section) {
  const router = useRouter()
  const [modal, setModal] = useState<{ monitor?: Monitor; initial?: MonitorInput }>({})
  const [modalOpened, setModalOpened] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const deletingRef = useRef(false)
  const { busy, exclude, excludeSeller, remove } = useCrawlResultActions()
  const lowest = summary?.lowestPrice
  const average = summary?.recentAverageTransactionPrice

  const destroy = async () => {
    if (deletingRef.current || !window.confirm(`モニター「${monitor.name}」を削除しますか？`)) return
    deletingRef.current = true
    setDeleting(true)
    try {
      const result = await destroyMonitor(monitor.id)
      if (result.status !== 200) {
        notifications.show({ color: 'red', message: 'モニターの削除に失敗しました' })
        return
      }
      notifications.show({ color: 'green', message: 'モニターを削除しました' })
      router.refresh()
    } catch {
      notifications.show({ color: 'red', message: 'モニターの削除に失敗しました' })
    } finally {
      deletingRef.current = false
      setDeleting(false)
    }
  }

  const openModal = (value: { monitor?: Monitor; initial?: MonitorInput }) => {
    setModal(value)
    setModalOpened(true)
  }

  return (
    <Flex component='section' direction='column' gap='sm' aria-label={monitor.name}>
      <Group justify='space-between' align='flex-end' gap='xs'>
        <Box miw={0}>
          <Title order={2} size='h4' fw={600} lh={1.25} style={breakWord}>
            <Anchor component={Link} href={`/product-monitoring/monitors/${monitor.id}`}>
              {monitor.name}
            </Anchor>
          </Title>
        </Box>
        <SettingRowMenu name={monitor.name} deleting={deleting} onEdit={() => openModal({ monitor })}
          onDuplicate={() => openModal({ initial: { ...monitor, name: `${monitor.name.slice(0, 255 - COPY_SUFFIX.length)}${COPY_SUFFIX}` } })}
          onDestroy={destroy} />
      </Group>
      <SimpleGrid component='dl' cols={2} spacing='md' m={0} maw={400}>
        <div>
          <Text component='dt' size='xs' c='dimmed'>販売中の最安値</Text>
          <Text component='dd' size='xl' fw={600} mt={4} style={tabularNums}>
            {summary === null ? '取得失敗' : lowest != null ? formatYen(lowest) : '—'}
            {lowest != null && average != null && (
              <>
                {' '}
                <Text span size='xs' fw={600} textWrap='nowrap'>{formatPercentDiff(lowest, average)}</Text>
              </>
            )}
          </Text>
          {lowest == null && (
            <Text size='xs' c='dimmed' mt={4}>{summary === null ? '再読み込みしてください' : '該当する収集結果なし'}</Text>
          )}
        </div>
        <div>
          <Text component='dt' size='xs' c='dimmed'>直近30日の平均取引価格</Text>
          <Text component='dd' size='xl' fw={600} mt={4} style={tabularNums}>
            {summary === null ? '取得失敗' : average != null ? formatYen(average) : '—'}
          </Text>
          {average == null && <Text size='xs' c='dimmed' mt={4}>{summary === null ? '再読み込みしてください' : '集計データなし'}</Text>}
        </div>
      </SimpleGrid>
      {crawlResults === null && (
        <Text role='alert' size='sm' c='red'>収集結果を取得できませんでした。再読み込みしてください。</Text>
      )}
      {crawlResults && crawlResults.length > 0 && (
        <Flex
          component='ol'
          aria-label='収集結果を新着順に表示'
          gap='sm'
          w='100%'
          m={0}
          p={0}
          pb={8}
          style={{ listStyle: 'none', overflowX: 'auto', scrollSnapType: 'x proximity' }}
        >
          {crawlResults.map((item) => (
            <li key={item.id} className={classes.item}>
              <CrawlResultCard crawlResult={item} disabled={busy} onExclude={exclude} onExcludeSeller={excludeSeller} onDelete={remove} />
            </li>
          ))}
        </Flex>
      )}
      <MonitorFormModal opened={modalOpened} monitor={modal.monitor} initial={modal.initial} onClose={() => setModalOpened(false)} />
    </Flex>
  )
}

export default function MonitorList({ sections }: Props) {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <Group justify='space-between' gap='xs'>
        <Title order={1} size='h3'>モニター</Title>
        <Button onClick={() => setAdding(true)}>モニターを追加</Button>
      </Group>
      {sections.length === 0 ? (
        <Text pt='md'>モニターはまだありません。</Text>
      ) : (
        <Stack gap={0} pt='md'>
          {sections.map((section, index) => (
            <Fragment key={section.monitor.id}>
              {index > 0 && <Divider my='lg' />}
              <WatchSection {...section} />
            </Fragment>
          ))}
        </Stack>
      )}
      <MonitorFormModal opened={adding} onClose={() => setAdding(false)} />
    </>
  )
}
