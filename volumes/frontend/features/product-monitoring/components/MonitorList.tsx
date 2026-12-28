'use client'

import { Fragment, useEffect, useState } from 'react'

import { Anchor, Box, Button, Divider, Flex, Group, SegmentedControl, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'

import type { CrawlResult, GetMonitorSummary, Monitor } from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'
import MonitorFormModal from '@/features/product-monitoring/components/MonitorFormModal'
import MonitorMenu from '@/features/product-monitoring/components/MonitorMenu'
import MonitorPrice from '@/features/product-monitoring/components/MonitorPrice'
import MonitorTable from '@/features/product-monitoring/components/MonitorTable'
import { useCrawlResultActions } from '@/features/product-monitoring/hooks/useCrawlResultActions'
import { MONITOR_VIEW_COOKIE, MONITOR_VIEWS, parseMonitorView, type MonitorView } from '@/features/product-monitoring/lib/monitorView'

import classes from './MonitorList.module.css'

type Section = { monitor: Monitor; crawlResults: CrawlResult[] | null; summary: GetMonitorSummary | null }
type Props = { sections: Section[]; initialView: MonitorView }
const breakWord = { overflowWrap: 'break-word' } as const

function WatchSection({ monitor, crawlResults, summary }: Section) {
  const { busy, exclude, excludeSeller, remove } = useCrawlResultActions()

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
        <MonitorMenu monitor={monitor} />
      </Group>
      <SimpleGrid component='dl' cols={2} spacing='md' m={0} maw={400}>
        <div>
          <Text component='dt' size='xs' c='dimmed'>販売中の最安値</Text>
          <MonitorPrice component='dd' monitorId={monitor.id} size='xl' mt={4} className={classes.price} summary={summary} kind='lowest' />
        </div>
        <div>
          <Text component='dt' size='xs' c='dimmed'>直近30日の平均取引価格</Text>
          <MonitorPrice component='dd' monitorId={monitor.id} size='xl' mt={4} className={classes.price} summary={summary} kind='average' />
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
    </Flex>
  )
}

const readSavedView = () =>
  parseMonitorView(document.cookie.match(new RegExp(`(?:^|; )${MONITOR_VIEW_COOKIE}=([^;]*)`))?.[1])

export default function MonitorList({ sections, initialView }: Props) {
  const [adding, setAdding] = useState(false)
  // 「戻る」では Next.js が前に受け取った initialView を使い回すので、ブラウザでは cookie を読み直す
  const [view, setView] = useState(() => (typeof document === 'undefined' ? initialView : readSavedView()))

  // Safari はスクリプトで書いた cookie を7日で消すので、変えたときだけでなく開くたびに書く
  useEffect(() => {
    document.cookie = `${MONITOR_VIEW_COOKIE}=${view}; path=/; max-age=31536000; samesite=lax`
  }, [view])

  return (
    <>
      <Group justify='space-between' gap='xs'>
        <Title order={1} size='h3'>モニター</Title>
        <Button onClick={() => setAdding(true)}>モニターを追加</Button>
      </Group>
      {sections.length === 0 ? (
        <Text pt='md'>モニターはまだありません。</Text>
      ) : (
        <Stack align='flex-start' gap='md' pt='md'>
          <SegmentedControl size='xs' aria-label='表示形式' data={[...MONITOR_VIEWS]} value={view} onChange={setView} />
          {view === 'numbers' ? (
            <MonitorTable sections={sections} />
          ) : (
            <Box w='100%'>
              {sections.map((section, index) => (
                <Fragment key={section.monitor.id}>
                  {index > 0 && <Divider my='lg' />}
                  <WatchSection {...section} />
                </Fragment>
              ))}
            </Box>
          )}
        </Stack>
      )}
      <MonitorFormModal opened={adding} onClose={() => setAdding(false)} />
    </>
  )
}
