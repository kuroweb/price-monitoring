'use client'

import { useRef, useState } from 'react'

import { Modal, Stack } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import {
  createMonitor,
  updateMonitor,
} from '@/features/product-monitoring/api/actions'
import type {
  Monitor,
  MonitorInput,
} from '@/features/product-monitoring/api/types'
import ExtractionCriteriaFields from '@/features/product-monitoring/components/ExtractionCriteriaFields'
import { formatWords, words } from '@/features/product-monitoring/lib/words'

type FormProps = {
  onClose: () => void
  monitor?: Monitor
  initial?: MonitorInput
}

type Props = FormProps & { opened: boolean }

export default function MonitorFormModal({ opened, onClose, monitor, initial }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={monitor ? 'モニターを更新' : 'モニターを追加'}
      closeButtonProps={{ 'aria-label': '閉じる' }}
    >
      <MonitorForm onClose={onClose} monitor={monitor} initial={initial} />
    </Modal>
  )
}

function MonitorForm({ onClose, monitor, initial }: FormProps) {
  const router = useRouter()
  const values = monitor ?? initial
  const [input, setInput] = useState<MonitorInput>(() => ({
    name: values?.name ?? '',
    enabled: values?.enabled ?? true,
    requiredKeywords: values?.requiredKeywords ?? [],
    negativeKeywords: values?.negativeKeywords ?? [],
    minPrice: values?.minPrice ?? null,
    maxPrice: values?.maxPrice ?? null,
    newestNotificationEnabled: values?.newestNotificationEnabled ?? false,
  }))
  const [required, setRequired] = useState(() => formatWords(input.requiredKeywords))
  const [excluded, setExcluded] = useState(() => formatWords(input.negativeKeywords))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlightRef = useRef(false)
  const change = (patch: Partial<MonitorInput>) =>
    setInput((value) => ({ ...value, ...patch }))

  const submit = async () => {
    if (inFlightRef.current) return
    if (!input.name.trim()) {
      setError('名前を入力してください')
      return
    }
    if (input.minPrice != null && input.maxPrice != null && input.minPrice > input.maxPrice) {
      setError('最低価格は最高価格以下にしてください')
      return
    }
    inFlightRef.current = true
    setBusy(true)
    setError('')
    try {
      const payload = {
        ...input,
        requiredKeywords: words(required),
        negativeKeywords: words(excluded),
      }
      const result = monitor
        ? await updateMonitor(monitor.id, payload)
        : await createMonitor(payload)
      if (!result.data) {
        setError(result.error?.message ?? '保存に失敗しました')
        return
      }
      notifications.show({
        color: 'green',
        message: monitor ? 'モニターを更新しました' : 'モニターを登録しました',
      })
      onClose()
      router.refresh()
    } catch {
      setError('通信に失敗しました。時間をおいて再試行してください。')
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Stack gap='md'>
        <fieldset disabled={busy} className='space-y-4 pt-4 max-sm:pt-0'>
          <label className='block'>
            名前
            <input
              className='input w-full'
              maxLength={255}
              value={input.name}
              onChange={(event) => change({ name: event.target.value })}
            />
          </label>
          <ExtractionCriteriaFields
            required={required}
            excluded={excluded}
            minPrice={input.minPrice}
            maxPrice={input.maxPrice}
            onRequiredChange={setRequired}
            onExcludedChange={setExcluded}
            onPriceChange={change}
          />
          <label className='flex items-center gap-2'>
            <input
              type='checkbox'
              className='checkbox'
              checked={input.enabled}
              onChange={(event) => change({ enabled: event.target.checked })}
            />
            最安値の変化を通知する
          </label>
          <label className='flex items-center gap-2'>
            <input
              type='checkbox'
              className='checkbox'
              checked={input.newestNotificationEnabled}
              onChange={(event) => change({ newestNotificationEnabled: event.target.checked })}
            />
            新着を通知する
          </label>
        </fieldset>
        {error && (
          <p role='alert' className='text-error'>
            {error}
          </p>
        )}
        <button disabled={busy} type='submit' className='btn btn-primary w-full'>
          {busy ? '保存中…' : monitor ? '更新' : '登録'}
        </button>
      </Stack>
    </form>
  )
}
