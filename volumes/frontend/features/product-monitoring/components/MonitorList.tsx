'use client'

import { Fragment, useRef, useState } from 'react'

import { Anchor, Button, Divider, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import SettingRowMenu from '@/components/ui/SettingRowMenu'
import { destroyMonitor } from '@/features/product-monitoring/api/actions'
import type { CrawlResult, GetMonitorSummary, Monitor, MonitorInput } from '@/features/product-monitoring/api/types'
import CrawlResultCard from '@/features/product-monitoring/components/CrawlResultCard'
import MonitorFormModal from '@/features/product-monitoring/components/MonitorFormModal'
import { useCrawlResultActions } from '@/features/product-monitoring/hooks/useCrawlResultActions'
import { formatYen } from '@/lib/format'

type Section = { monitor: Monitor; crawlResults: CrawlResult[] | null; summary: GetMonitorSummary | null }
type Props = { sections: Section[] }
const COPY_SUFFIX = '（コピー）'

function WatchSection({ monitor, crawlResults, summary }: Section) {
  const router = useRouter()
  const [modal, setModal] = useState<{ monitor?: Monitor; initial?: MonitorInput }>({})
  const [modalOpened, setModalOpened] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const deletingRef = useRef(false)
  const { busy, exclude, excludeSeller, remove } = useCrawlResultActions()
  const lowest = summary?.lowestPrice
  const average = summary?.latestAverageTransactionPrice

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
    <section className='min-w-0 space-y-3' aria-label={monitor.name}>
      <div className='flex flex-wrap items-end justify-between gap-2'>
        <div className='min-w-0'>
          <h2 className='break-words text-lg font-semibold leading-tight'>
            <Anchor component={Link} href={`/product-monitoring/monitors/${monitor.id}`}>
              {monitor.name}
            </Anchor>
          </h2>
        </div>
        <SettingRowMenu name={monitor.name} deleting={deleting} onEdit={() => openModal({ monitor })}
          onDuplicate={() => openModal({ initial: { ...monitor, name: `${monitor.name.slice(0, 255 - COPY_SUFFIX.length)}${COPY_SUFFIX}` } })}
          onDestroy={destroy} />
      </div>
      <dl className='grid grid-cols-2 gap-4'>
        <div>
          <dt className='text-xs opacity-60'>販売中の最安値</dt>
          <dd className='mt-1 text-xl font-semibold tabular-nums'>
            {summary === null ? '取得失敗' : lowest != null ? formatYen(lowest) : '—'}
          </dd>
          {lowest == null && (
            <p className='mt-1 text-xs opacity-55'>{summary === null ? '再読み込みしてください' : '該当する収集結果なし'}</p>
          )}
        </div>
        <div>
          <dt className='text-xs opacity-60'>直近の平均取引価格</dt>
          <dd className='mt-1 text-xl font-semibold tabular-nums'>
            {summary === null ? '取得失敗' : average != null ? formatYen(average) : '—'}
          </dd>
          {average == null && <p className='mt-1 text-xs opacity-55'>{summary === null ? '再読み込みしてください' : '集計データなし'}</p>}
        </div>
      </dl>
      {crawlResults === null && (
        <Text role='alert' size='sm' c='red'>収集結果を取得できませんでした。再読み込みしてください。</Text>
      )}
      {crawlResults && crawlResults.length > 0 && (
        <div className='min-w-0'>
          <ol aria-label='収集結果を新着順に表示' className='flex w-full snap-x gap-3 overflow-x-auto pb-2'>
            {crawlResults.map((item) => (
              <li key={item.id} className='w-40 shrink-0 snap-start sm:w-44'>
                <CrawlResultCard crawlResult={item} disabled={busy} onExclude={exclude} onExcludeSeller={excludeSeller} onDelete={remove} />
              </li>
            ))}
          </ol>
        </div>
      )}
      <MonitorFormModal opened={modalOpened} monitor={modal.monitor} initial={modal.initial} onClose={() => setModalOpened(false)} />
    </section>
  )
}

export default function MonitorList({ sections }: Props) {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Title order={1} size='h3'>モニター</Title>
        <Button onClick={() => setAdding(true)}>モニターを追加</Button>
      </div>
      {sections.length === 0 ? (
        <p className='pt-4'>モニターはまだありません。</p>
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
