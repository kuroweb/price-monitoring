'use client'

import { useEffect } from 'react'

import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'

import {
  ScrollableModalBody,
  ScrollableModalBox,
  ScrollableModalFooter,
  ScrollableModalForm,
} from '@/components/ui/ScrollableModalBox'
import { createWatchTarget, updateWatchTarget } from '@/features/backmarket-monitoring/api/actions'
import type {
  WatchTarget,
  CreateWatchTargetData,
  UpdateWatchTargetData,
} from '@/features/backmarket-monitoring/api/types'
import {
  CRAWL_INTERVALS,
  DEFAULT_CRAWL_INTERVAL_MINUTES,
} from '@/features/backmarket-monitoring/lib/crawlIntervals'
import { formatModels, parseModels } from '@/features/backmarket-monitoring/lib/models'

type FormValues = Omit<CreateWatchTargetData, 'models'> & { models: string }

type Props = {
  isOpen: boolean
  onClose: () => void
  target?: WatchTarget
  mode: 'create' | 'edit'
}

const WatchTargetFormModal = ({ isOpen, onClose, target, mode }: Props) => {
  const router = useRouter()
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

  const onSubmit = async (values: FormValues) => {
    const data: CreateWatchTargetData | UpdateWatchTargetData = {
      ...values,
      models: parseModels(values.models),
    }
    try {
      const res =
        mode === 'create' || !target?.id
          ? await createWatchTarget(data)
          : await updateWatchTarget(target.id, data)

      if (res.status === 200) {
        toast.success(mode === 'create' ? '収集設定を追加しました' : '収集設定を更新しました')
        onClose()
      } else {
        toast.error(
          mode === 'create' ? '収集設定の追加に失敗しました' : '収集設定の更新に失敗しました',
        )
      }
      router.refresh()
    } catch {
      toast.error('収集設定の保存に失敗しました')
    }
  }

  return (
    <>
      <input type='checkbox' className='modal-toggle' checked={isOpen} onChange={() => onClose()} />
      <div className='modal' role='dialog'>
        <ScrollableModalBox
          title={mode === 'create' ? '収集設定を追加' : '収集設定を更新'}
          onClose={onClose}
        >
          <ScrollableModalForm onSubmit={handleSubmit(onSubmit)}>
            <ScrollableModalBody>
              <div className='space-y-3 pt-4 max-sm:pt-0'>
                <fieldset disabled={isSubmitting} className='fieldset w-full'>
                  <legend className='fieldset-legend'>名前</legend>
                  <input {...register('name', { required: true })} className='input w-full' />
                </fieldset>
                <fieldset disabled={isSubmitting} className='fieldset w-full'>
                  <legend className='fieldset-legend'>出品者ページの URL</legend>
                  <input
                    {...register('sellerUrl', { required: true })}
                    placeholder='https://www.backmarket.co.jp/ja-jp/s/...'
                    className='input w-full'
                  />
                </fieldset>
                <fieldset disabled={isSubmitting} className='fieldset w-full'>
                  <legend className='fieldset-legend'>モデル</legend>
                  <textarea
                    {...register('models', {
                      validate: (value) => parseModels(value).length > 0,
                    })}
                    placeholder='Mac Studio, Mac mini'
                    rows={2}
                    className='textarea w-full'
                  />
                  <p className='label'>
                    出品者ページの絞り込みの「モデル」と同じ名前を、カンマか改行で区切って入れる
                  </p>
                </fieldset>
                <label className='block'>
                  取得間隔
                  <select
                    disabled={isSubmitting}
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
                <label className='label cursor-pointer justify-start gap-3'>
                  <input
                    type='checkbox'
                    disabled={isSubmitting}
                    {...register('enabled')}
                    className='checkbox checkbox-sm'
                  />
                  <span>有効</span>
                </label>
              </div>
            </ScrollableModalBody>
            <ScrollableModalFooter>
              <button disabled={isSubmitting} type='submit' className='btn btn-primary w-full'>
                {isSubmitting
                  ? mode === 'create'
                    ? '登録中…'
                    : '保存中…'
                  : mode === 'create'
                    ? '登録'
                    : '更新'}
              </button>
            </ScrollableModalFooter>
          </ScrollableModalForm>
        </ScrollableModalBox>
        <button
          type='button'
          onClick={onClose}
          className='modal-backdrop'
          aria-label='背景から閉じる'
        />
      </div>
    </>
  )
}

export default WatchTargetFormModal
