'use client'

import { useRef, useState } from 'react'

import { Badge, Button, Checkbox, Fieldset, Group, Modal, NativeSelect, Stack, Text, TextInput, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import { createCrawlSetting, updateCrawlSetting } from '@/features/product-monitoring/api/crawlSettings'
import type { CrawlSetting, CrawlSettingInput } from '@/features/product-monitoring/api/types'
import RetentionCriteriaFields from '@/features/product-monitoring/components/RetentionCriteriaFields'
import { platformName, searchUrlPlatform } from '@/features/product-monitoring/lib/platform'
import { formatWords, words } from '@/features/product-monitoring/lib/words'

const MAX_SEARCH_URLS = 5
// 定期取得は10分ごとに起動するので、取得間隔は10分の倍数にする。バックエンドの選択肢と揃える
const CRAWL_INTERVALS: [number, string][] = [
  ...[10, 20, 30, 40, 50].map((minutes): [number, string] => [minutes, `${minutes}分`]),
  ...[1, 2, 3, 4, 6, 8, 12].map((hours): [number, string] => [hours * 60, `${hours}時間`]),
  [1440, '1日'],
]

const empty = (): CrawlSettingInput => ({
  name: '',
  enabled: false,
  crawlIntervalMinutes: 60,
  searchKeyword: null,
  platforms: [],
  searchUrls: [''],
  requiredKeywords: [],
  negativeKeywords: [],
  minPrice: null,
  maxPrice: null,
})

type FormProps = {
  onClose: () => void
  setting?: CrawlSetting
  initial?: CrawlSettingInput
}

type Props = FormProps & { opened: boolean }

export default function CrawlSettingFormModal({ opened, onClose, setting, initial }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={setting ? '収集設定を更新' : '収集設定を追加'}
      closeButtonProps={{ 'aria-label': '閉じる' }}
    >
      <CrawlSettingForm onClose={onClose} setting={setting} initial={initial} />
    </Modal>
  )
}

function CrawlSettingForm({ onClose, setting, initial }: FormProps) {
  const router = useRouter()
  const source = setting ?? initial
  const [input, setInput] = useState<CrawlSettingInput>(() =>
    source
      ? { ...source, searchUrls: source.searchUrls.length ? source.searchUrls : [''] }
      : empty(),
  )
  const [required, setRequired] = useState(() => formatWords(input.requiredKeywords))
  const [excluded, setExcluded] = useState(() => formatWords(input.negativeKeywords))
  const nextKeyRef = useRef(input.searchUrls.length)
  const [rowKeys, setRowKeys] = useState(() => input.searchUrls.map((_, i) => i))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlightRef = useRef(false)
  const change = (patch: Partial<CrawlSettingInput>) => {
    setInput((value) => ({ ...value, ...patch }))
  }
  const payload = () => ({
    ...input,
    searchKeyword: input.searchKeyword?.trim() || null,
    searchUrls: input.searchUrls.map((url) => url.trim()).filter(Boolean),
    requiredKeywords: words(required),
    negativeKeywords: words(excluded),
  })
  const perform = async (action: () => Promise<void>) => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setBusy(true)
    setError('')
    try {
      await action()
    } catch {
      setError('通信に失敗しました。時間をおいて再試行してください。')
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }
  const valid = () => {
    const hasKeyword = Boolean(input.searchKeyword?.trim())
    const hasPlatforms = input.platforms.length > 0
    if (hasKeyword !== hasPlatforms || (!hasKeyword && !input.searchUrls.some((url) => url.trim()))) {
      setError('検索ワードとサイト、または検索結果URLを入力してください')
      return false
    }
    if (
      [input.minPrice, input.maxPrice].some(
        (price) => price != null && (!Number.isSafeInteger(price) || price < 0),
      ) ||
      (input.minPrice != null && input.maxPrice != null && input.minPrice > input.maxPrice)
    ) {
      setError('価格は0以上の整数で、最低価格は最高価格以下にしてください')
      return false
    }
    return true
  }
  const submit = () =>
    perform(async () => {
      if (!valid()) return
      if (!input.name.trim()) {
        setError('名前を入力してください')
        return
      }
      const result = setting
        ? await updateCrawlSetting(setting.id, payload())
        : await createCrawlSetting(payload())
      if (!result.data) {
        setError(result.error?.message ?? '保存に失敗しました')
        return
      }
      notifications.show({
        color: 'green',
        message: setting ? '収集設定を更新しました' : '収集設定を登録しました',
      })
      onClose()
      router.refresh()
    })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Stack gap='md'>
        <Fieldset disabled={busy} variant='unstyled' m={0} pt={{ base: 0, sm: 'md' }}>
          <Stack gap='md'>
            <TextInput
              label='名前'
              maxLength={255}
              value={input.name}
              onChange={(event) => change({ name: event.target.value })}
            />
            <Checkbox
              label='収集を有効にする'
              checked={input.enabled}
              onChange={(event) => change({ enabled: event.target.checked })}
            />
            <NativeSelect
              label='取得間隔'
              data={CRAWL_INTERVALS.map(([value, label]) => ({ value: String(value), label }))}
              value={String(input.crawlIntervalMinutes)}
              onChange={(event) => change({ crawlIntervalMinutes: Number(event.target.value) })}
            />
            <TextInput
              label='検索ワード'
              maxLength={255}
              value={input.searchKeyword ?? ''}
              onChange={(event) => change({ searchKeyword: event.target.value })}
            />
            <Checkbox.Group
              label='サイト'
              value={input.platforms}
              onChange={(platforms) => change({ platforms })}
            >
              <Group gap='sm'>
                {['mercari', 'yahoo_auction', 'yahoo_fleamarket', 'iosys', 'janpara', 'treasure_factory'].map((platform) => (
                  <Checkbox key={platform} value={platform} label={platformName(platform)} />
                ))}
              </Group>
            </Checkbox.Group>
            <Title order={3} size='h5'>検索結果URL</Title>
            {input.searchUrls.map((url, index) => (
              <Group key={rowKeys[index]} align='flex-end' gap='xs'>
                <TextInput
                  flex={1}
                  miw={0}
                  label={`検索結果URL ${index + 1}`}
                  value={url}
                  placeholder='https://…'
                  onChange={(event) =>
                    change({
                      searchUrls: input.searchUrls.map((value, i) =>
                        i === index ? event.target.value : value,
                      ),
                    })
                  }
                />
                {url.trim() && (
                  <Badge variant='outline' mb='xs'>{platformName(searchUrlPlatform(url))}</Badge>
                )}
                <Button
                  variant='default'
                  aria-label={`検索結果URL ${index + 1}を削除`}
                  onClick={() => {
                    change({ searchUrls: input.searchUrls.filter((_, i) => i !== index) })
                    setRowKeys((keys) => keys.filter((_, i) => i !== index))
                  }}
                >
                  削除
                </Button>
              </Group>
            ))}
            <Button
              variant='default'
              style={{ alignSelf: 'flex-start' }}
              disabled={input.searchUrls.length >= MAX_SEARCH_URLS}
              onClick={() => {
                change({ searchUrls: [...input.searchUrls, ''] })
                setRowKeys((keys) => [...keys, nextKeyRef.current++])
              }}
            >
              URLを追加
            </Button>
            <Title order={3} size='h5'>保存条件（各項目は任意）</Title>
            <RetentionCriteriaFields
              required={required}
              excluded={excluded}
              minPrice={input.minPrice}
              maxPrice={input.maxPrice}
              onRequiredChange={setRequired}
              onExcludedChange={setExcluded}
              onPriceChange={change}
            />
          </Stack>
        </Fieldset>
        {error && (
          <Text role='alert' c='red'>
            {error}
          </Text>
        )}
        <Button disabled={busy} type='submit' fullWidth>
          {busy ? '保存中…' : setting ? '更新' : '登録'}
        </Button>
      </Stack>
    </form>
  )
}
