'use client'

import { useRef, useState } from 'react'

import { Anchor, Badge, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import SettingRowMenu from '@/components/ui/SettingRowMenu'
import { destroyCrawlSetting } from '@/features/product-monitoring/api/actions'
import type {
  CrawlResult,
  CrawlSetting,
  CrawlSettingInput,
} from '@/features/product-monitoring/api/types'
import CrawlSettingFormModal from '@/features/product-monitoring/components/CrawlSettingFormModal'

import { useCrawlResultActions } from '../hooks/useCrawlResultActions'

import CrawlResultCard from './CrawlResultCard'
import CrawlStatusList from './CrawlStatusList'

const PREVIEW_COUNT = 8
const COPY_SUFFIX = '（コピー）'
// 初期値には入力欄の maxLength が効かないため、name 列の上限 255 文字に収める
const copyName = (name: string) => `${name.slice(0, 255 - COPY_SUFFIX.length)}${COPY_SUFFIX}`

interface Props {
  crawlSetting: CrawlSetting
  crawlResults: CrawlResult[]
}

export default function CrawlSettingSection({
  crawlSetting,
  crawlResults,
}: Props) {
  const href = `/product-monitoring/crawl-settings/${crawlSetting.id}`
  const stalled = crawlSetting.crawlStatuses.some((status) => status.stalled)
  const { busy, exclude, excludeSeller, remove } = useCrawlResultActions()
  const router = useRouter()
  const [modal, setModal] = useState<{
    setting?: CrawlSetting
    initial?: CrawlSettingInput
  }>({})
  const [modalOpened, setModalOpened] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const deletingRef = useRef(false)

  const destroy = async () => {
    if (
      deletingRef.current ||
      !window.confirm(`収集設定「${crawlSetting.name}」を削除しますか？`)
    )
      return
    deletingRef.current = true
    setDeleting(true)
    try {
      const result = await destroyCrawlSetting(crawlSetting.id)
      if (result.status !== 200) {
        notifications.show({ color: 'red', message: '収集設定の削除に失敗しました' })
        return
      }
      notifications.show({ color: 'green', message: '収集設定を削除しました' })
      router.refresh()
    } catch {
      notifications.show({ color: 'red', message: '収集設定の削除に失敗しました' })
    } finally {
      deletingRef.current = false
      setDeleting(false)
    }
  }

  const openModal = (value: { setting?: CrawlSetting; initial?: CrawlSettingInput }) => {
    setModal(value)
    setModalOpened(true)
  }

  return (
    <section className='space-y-3' aria-label={crawlSetting.name}>
      <div className='flex flex-wrap items-end justify-between gap-2'>
        <div className='flex flex-wrap items-center gap-2'>
          <Title order={2} size='h4'>
            <Anchor component={Link} href={href} inherit c='bright' underline='hover'>
              {crawlSetting.name}
            </Anchor>
          </Title>
          {stalled && <Badge color='red'>取得が止まっています</Badge>}
        </div>
        <div className='flex gap-1'>
          <SettingRowMenu
            name={crawlSetting.name}
            deleting={deleting}
            onEdit={() => openModal({ setting: crawlSetting })}
            onDuplicate={() =>
              openModal({
                initial: {
                  ...crawlSetting,
                  name: copyName(crawlSetting.name),
                },
              })
            }
            onDestroy={destroy}
          />
        </div>
      </div>
      <CrawlStatusList crawlStatuses={crawlSetting.crawlStatuses} />
      {crawlResults.length === 0 ? (
        <Text size='sm' c='dimmed'>収集結果はありません。</Text>
      ) : (
        <ul className='flex snap-x gap-3 overflow-x-auto pb-2'>
          {crawlResults.slice(0, PREVIEW_COUNT).map((item) => (
            <li key={item.id} className='w-40 shrink-0 snap-start sm:w-44'>
              <CrawlResultCard
                crawlResult={item}
                disabled={busy}
                onExclude={exclude}
                onExcludeSeller={excludeSeller}
                onDelete={remove}
              />
            </li>
          ))}
        </ul>
      )}
        <CrawlSettingFormModal
        opened={modalOpened}
          setting={modal.setting}
          initial={modal.initial}
        onClose={() => setModalOpened(false)}
        />
    </section>
  )
}
