'use client'

import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import { createExcludedSeller, destroyExcludedSeller } from '@/features/product-monitoring/api/actions'
import type { ExcludedSeller } from '@/features/product-monitoring/api/types'
import { platformName } from '@/features/product-monitoring/lib/platform'

// 選択肢を出すだけで、対象サイトかどうかの判定はバックエンドが行う
const PLATFORMS = ['mercari', 'yahoo_fleamarket', 'yahoo_auction']

interface Props {
  excludedSellers: ExcludedSeller[]
}

export default function ExcludedSellerList({ excludedSellers }: Props) {
  const router = useRouter()
  const [platform, setPlatform] = useState(PLATFORMS[0])
  const [sellerId, setSellerId] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlightRef = useRef(false)
  const platformId = useId()

  const perform = async (action: () => Promise<boolean>) => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setBusy(true)
    try {
      if (await action()) router.refresh()
    } catch {
      notifications.show({ color: 'red', message: '通信に失敗しました' })
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    return perform(async () => {
      const result = await createExcludedSeller({ platform, sellerId: sellerId.trim() })
      if (!result.data) {
        notifications.show({
          color: 'red',
          message: result.status === 409 ? 'この出品者は登録済みです' : (result.error?.message ?? '登録に失敗しました'),
        })
        return false
      }
      setSellerId('')
      notifications.show({ color: 'green', message: '出品者を除外しました' })
      return true
    })
  }

  const release = (seller: ExcludedSeller) =>
    perform(async () => {
      if (!window.confirm(`${platformName(seller.platform)}の出品者「${seller.sellerId}」の除外を解除しますか？`)) return false
      const result = await destroyExcludedSeller(seller.id)
      if (result.status !== 200) {
        notifications.show({ color: 'red', message: '解除に失敗しました' })
        return false
      }
      notifications.show({ color: 'green', message: '除外を解除しました' })
      return true
    })

  return (
    <div className='space-y-4'>
      <p className='text-sm opacity-80'>
        サイトの出品者IDと完全に一致する出品を、表示・通知・集計から外します。出品者IDが分からない出品は外れません。
      </p>
      <form className='grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-end' onSubmit={submit}>
        <div>
          <label className='block' htmlFor={platformId}>サイト</label>
          <select
            id={platformId}
            className='select w-full'
            value={platform}
            disabled={busy}
            onChange={(event) => setPlatform(event.target.value)}
          >
            {PLATFORMS.map((value) => (
              <option key={value} value={value}>
                {platformName(value)}
              </option>
            ))}
          </select>
        </div>
        <label className='block min-w-0'>
          出品者ID
          <input
            className='input w-full'
            value={sellerId}
            disabled={busy}
            maxLength={255}
            required
            onChange={(event) => setSellerId(event.target.value)}
          />
        </label>
        <button type='submit' className='btn btn-primary' disabled={busy || sellerId.trim() === ''}>
          登録
        </button>
      </form>
      {excludedSellers.length === 0 ? (
        <div>除外する出品者はまだありません。</div>
      ) : (
        <div className='overflow-x-auto'>
          <table className='table'>
            <thead>
              <tr>
                <th>サイト</th>
                <th>出品者ID</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {excludedSellers.map((seller) => (
                <tr key={seller.id}>
                  <td className='whitespace-nowrap'>{platformName(seller.platform)}</td>
                  <td className='break-all'>{seller.sellerId}</td>
                  <td className='w-1/12'>
                    <button
                      type='button'
                      className='btn btn-ghost btn-sm whitespace-nowrap'
                      disabled={busy}
                      aria-label={`${platformName(seller.platform)}の出品者「${seller.sellerId}」の除外を解除する`}
                      onClick={() => release(seller)}
                    >
                      解除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
