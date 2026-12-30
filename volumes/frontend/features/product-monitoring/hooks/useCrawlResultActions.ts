'use client'

import { useRef, useState } from 'react'

import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import { destroyCrawlResult } from '@/features/product-monitoring/api/crawlResults'
import { syncCrawlSetting } from '@/features/product-monitoring/api/crawlSettings'
import { createExcludedListing } from '@/features/product-monitoring/api/excludedListings'
import { createExcludedSeller } from '@/features/product-monitoring/api/excludedSellers'
import type { CrawlResult } from '@/features/product-monitoring/api/types'
import { platformName } from '@/features/product-monitoring/lib/platform'

// 検索結果はクライアントの状態で router.refresh() では変わらないので、呼び出し側は検索のやり直しを onChanged に渡す
export const useCrawlResultActions = (onChanged?: () => Promise<void> | void) => {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const inFlightRef = useRef(false)
  const perform = async (action: () => Promise<boolean>) => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setBusy(true)
    try {
      if (await action()) {
        await onChanged?.()
        router.refresh()
      }
    } catch {
      notifications.show({ color: 'red', message: '通信に失敗しました' })
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }
  const sync = (crawlSettingId: number) =>
    perform(async () => {
      const result = await syncCrawlSetting(crawlSettingId)
      if (!result.data) {
        notifications.show({ color: 'red', message: result.error?.message ?? '取得に失敗しました' })
        return false
      }
      notifications.show({
        color: 'green',
        message: '取得を開始しました。しばらくしてから再読み込みしてください',
      })
      return false
    })
  const exclude = (item: CrawlResult) =>
    perform(async () => {
      if (!window.confirm(`「${item.name}」を除外しますか？`)) return false
      const result = await createExcludedListing({ platform: item.platform, externalId: item.externalId })
      // 別の収集設定の同じ出品で除外済みなら目的の状態にはなっているので、画面だけ読み直す
      if (result.status === 409) {
        notifications.show({ color: 'green', message: 'この出品は除外済みです' })
        return true
      }
      if (!result.data) {
        notifications.show({ color: 'red', message: '除外に失敗しました' })
        return false
      }
      return true
    })
  const excludeSeller = (item: CrawlResult) =>
    perform(async () => {
      const { sellerId } = item
      if (!sellerId) return false
      const seller = `${platformName(item.platform)}の出品者「${sellerId}」`
      if (!window.confirm(`${seller}の出品をすべて除外しますか？`)) return false
      const result = await createExcludedSeller({ platform: item.platform, sellerId })
      // 登録済みなら目的の状態にはなっているので、画面だけ読み直す
      if (result.status === 409) {
        notifications.show({ color: 'green', message: 'この出品者は除外済みです' })
        return true
      }
      if (!result.data) {
        notifications.show({
          color: 'red',
          message: result.error?.message ?? '出品者の除外に失敗しました',
        })
        return false
      }
      notifications.show({ color: 'green', message: '出品者を除外しました' })
      return true
    })

  const remove = (item: CrawlResult) =>
    perform(async () => {
      if (!window.confirm(`「${item.name}」を削除しますか？再取得時に再登録されることがあります。`)) return false
      const result = await destroyCrawlResult(item.id)
      if (result.status !== 200) {
        notifications.show({ color: 'red', message: '削除に失敗しました' })
        return false
      }
      return true
    })

  return { busy, sync, exclude, excludeSeller, remove }
}
