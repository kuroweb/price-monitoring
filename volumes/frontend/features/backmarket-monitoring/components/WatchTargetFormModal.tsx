'use client'

import { useEffect, useEffectEvent, useState } from 'react'

import { Button, Checkbox, Fieldset, Modal, NativeSelect, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'

import type { WatchTarget, CreateWatchTargetData } from '@/features/backmarket-monitoring/api/types'
import { createWatchTarget, updateWatchTarget } from '@/features/backmarket-monitoring/api/watchTargets'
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

  // 保存に失敗した後の取り直しでも target は新しくなるので、target の変化では入力を戻さない
  const resetToTarget = useEffectEvent(() => {
    reset({
      name: target?.name || '',
      sellerUrl: target?.sellerUrl || '',
      models: formatModels(target?.models ?? []),
      enabled: target?.enabled ?? true,
      crawlIntervalMinutes: target?.crawlIntervalMinutes ?? DEFAULT_CRAWL_INTERVAL_MINUTES,
    })
  })

  // 閉じる transition の間も中身が見えるので、入力は閉じたときでなく開いたときに戻す
  useEffect(() => {
    if (isOpen) resetToTarget()
  }, [isOpen])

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
        // 利用者に見せる理由の文が付くのは 400 だけで、503 などには英語の定型文が付く
        const reason = res.status === 400 ? res.error?.message : undefined
        setError(
          reason ??
            (mode === 'create' ? '収集設定の追加に失敗しました' : '収集設定の更新に失敗しました'),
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
    <Modal
      opened={isOpen}
      onClose={close}
      title={mode === 'create' ? '収集設定を追加' : '収集設定を更新'}
      closeButtonProps={{ 'aria-label': '閉じる' }}
    >
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
        <Stack gap='md'>
          <Fieldset variant='unstyled' disabled={isSubmitting} m={0} pt={{ base: 0, sm: 'md' }}>
            <Stack gap='md'>
              <TextInput label='名前' maxLength={255} {...register('name', { required: true })} />
              <TextInput
                label='出品者ページの URL'
                // `?` と `#` 以降は保存しないので、モデルで絞った長い URL を貼って末尾が切れても、保存する値は変わらない
                maxLength={255}
                {...register('sellerUrl', { required: true })}
                placeholder='https://www.backmarket.co.jp/ja-jp/s/...'
              />
              <Textarea
                label='モデル'
                description='出品者ページの絞り込みの「モデル」と同じ名前を、カンマか改行で区切って入れる'
                {...register('models', {
                  validate: (value) => parseModels(value).length > 0,
                })}
                placeholder='Mac Studio, Mac mini'
                rows={2}
              />
              <NativeSelect
                label='取得間隔'
                {...register('crawlIntervalMinutes', { valueAsNumber: true })}
                data={CRAWL_INTERVALS.map(([value, label]) => ({ value: String(value), label }))}
              />
              <Checkbox label='有効' {...register('enabled')} />
            </Stack>
          </Fieldset>
          {error && (
            <Text role='alert' c='red'>
              {error}
            </Text>
          )}
          <Button disabled={isSubmitting} type='submit' fullWidth>
            {isSubmitting ? '保存中…' : mode === 'create' ? '登録' : '更新'}
          </Button>
        </Stack>
      </form>
    </Modal>
  )
}

export default WatchTargetFormModal
