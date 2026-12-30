'use client'

import { useRef, useState } from 'react'

import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import SettingRowMenu from '@/components/ui/SettingRowMenu'
import { destroyMonitor } from '@/features/product-monitoring/api/monitors'
import type { Monitor, MonitorInput } from '@/features/product-monitoring/api/types'

import MonitorFormModal from './MonitorFormModal'

const COPY_SUFFIX = '（コピー）'

export default function MonitorMenu({ monitor }: { monitor: Monitor }) {
  const router = useRouter()
  const [modal, setModal] = useState<{ monitor?: Monitor; initial?: MonitorInput }>({})
  const [modalOpened, setModalOpened] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const deletingRef = useRef(false)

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
    <>
      <SettingRowMenu name={monitor.name} deleting={deleting} onEdit={() => openModal({ monitor })}
        onDuplicate={() => openModal({ initial: { ...monitor, name: `${monitor.name.slice(0, 255 - COPY_SUFFIX.length)}${COPY_SUFFIX}` } })}
        onDestroy={destroy} />
      <MonitorFormModal opened={modalOpened} monitor={modal.monitor} initial={modal.initial} onClose={() => setModalOpened(false)} />
    </>
  )
}
