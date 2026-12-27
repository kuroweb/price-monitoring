'use client'

import { useEffect, useId, useState } from 'react'

import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'

import {
  ScrollableModal,
  ScrollableModalBody,
  ScrollableModalFooter,
  ScrollableModalForm,
} from '@/components/ui/ScrollableModalBox'
import { createWatchTarget, updateWatchTarget } from '@/features/backmarket-monitoring/api/actions'
import type { WatchTarget, CreateWatchTargetData } from '@/features/backmarket-monitoring/api/types'
import {
  CRAWL_INTERVALS,
  DEFAULT_CRAWL_INTERVAL_MINUTES,
} from '@/features/backmarket-monitoring/lib/crawlIntervals'
import { formatModels, parseModels } from '@/features/backmarket-monitoring/lib/models'

import type { FieldErrors } from 'react-hook-form'

type FormValues = Omit<CreateWatchTargetData, 'models'> & { models: string }

type Props = {
  isOpen: boolean
  onClose: () => void
  target?: WatchTarget
  mode: 'create' | 'edit'
}

const WatchTargetFormModal = ({ isOpen, onClose, target, mode }: Props) => {
  const router = useRouter()
  const modelsHelpId = useId()
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      name: '',
      sellerUrl: '',
      models: '',
      enabled: true,
      crawlIntervalMinutes: DEFAULT_CRAWL_INTERVAL_MINUTES,
    },
  })

  useEffect(() => {
    reset({
      name: target?.name || '',
      sellerUrl: target?.sellerUrl || '',
      models: formatModels(target?.models ?? []),
      enabled: target?.enabled ?? true,
      crawlIntervalMinutes: target?.crawlIntervalMinutes ?? DEFAULT_CRAWL_INTERVAL_MINUTES,
    })
  }, [reset, target])

  const [error, setError] = useState('')

  const close = () => {
    setError('')
    onClose()
  }

  const onSubmit = async (values: FormValues) => {
    setError('')
    const data: CreateWatchTargetData = {
      ...values,
      models: parseModels(values.models),
    }
    try {
      const res =
        mode === 'create' || !target?.id
          ? await createWatchTarget(data)
          : await updateWatchTarget(target.id, data)

      if (res.status === 200) {
        notifications.show({
          color: 'green',
          message: mode === 'create' ? '収集設定を追加しました' : '収集設定を更新しました',
        })
        close()
      } else {
        setError(
          mode === 'create' ? '収集設定の追加に失敗しました' : '収集設定の更新に失敗しました',
        )
      }
      router.refresh()
    } catch {
      setError('通信に失敗しました。時間をおいて再試行してください。')
    }
  }

  const onInvalid = (errors: FieldErrors<FormValues>) => {
    setError(
      (errors.name && '名前を入力してください') ||
        (errors.sellerUrl && '出品者ページの URL を入力してください') ||
        'モデルを入力してください',
    )
  }

  return (
    <ScrollableModal
      open={isOpen}
      title={mode === 'create' ? '収集設定を追加' : '収集設定を更新'}
      onClose={close}
    >
      <ScrollableModalForm onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
        <ScrollableModalBody>
          <fieldset disabled={isSubmitting} className='space-y-4 pt-4 max-sm:pt-0'>
            <label className='block'>
              名前
              <input {...register('name', { required: true })} className='input w-full' />
            </label>
            <label className='block'>
              出品者ページの URL
              <input
                {...register('sellerUrl', { required: true })}
                placeholder='https://www.backmarket.co.jp/ja-jp/s/...'
                className='input w-full'
              />
            </label>
            <div>
              <label className='block'>
                モデル
                <textarea
                  {...register('models', {
                    validate: (value) => parseModels(value).length > 0,
                  })}
                  placeholder='Mac Studio, Mac mini'
                  rows={2}
                  aria-describedby={modelsHelpId}
                  className='textarea w-full'
                />
              </label>
              <p id={modelsHelpId} className='mt-1 text-sm text-base-content/70'>
                出品者ページの絞り込みの「モデル」と同じ名前を、カンマか改行で区切って入れる
              </p>
            </div>
            <label className='block'>
              取得間隔
              <select
                {...register('crawlIntervalMinutes', { valueAsNumber: true })}
                className='select w-full'
              >
                {CRAWL_INTERVALS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className='flex items-center gap-2'>
              <input type='checkbox' {...register('enabled')} className='checkbox checkbox-sm' />
              有効
            </label>
          </fieldset>
          {error && (
            <p role='alert' className='pt-3 text-error'>
              {error}
            </p>
          )}
        </ScrollableModalBody>
        <ScrollableModalFooter>
          <button disabled={isSubmitting} type='submit' className='btn btn-primary w-full'>
            {isSubmitting ? '保存中…' : mode === 'create' ? '登録' : '更新'}
          </button>
        </ScrollableModalFooter>
      </ScrollableModalForm>
    </ScrollableModal>
  )
}

export default WatchTargetFormModal
