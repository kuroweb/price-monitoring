'use client'

import { useRef, useState } from 'react'

import { Anchor, Button } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import NextImage from 'next/image'
import { useRouter } from 'next/navigation'

import { destroyExcludedListing } from '@/features/product-monitoring/api/actions'
import type { DisplayedExcludedListing } from '@/features/product-monitoring/api/types'
import { platformName } from '@/features/product-monitoring/lib/platform'

interface Props {
  excludedListings: DisplayedExcludedListing[]
}

export default function ExcludedListingList({ excludedListings }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const inFlightRef = useRef(false)

  // 収集結果が残っていない出品は名前が分からないので、出品IDで示す
  const label = (listing: DisplayedExcludedListing) => listing.name ?? listing.externalId

  const restore = async (listing: DisplayedExcludedListing) => {
    if (inFlightRef.current) return
    if (!window.confirm(`「${label(listing)}」の除外を取り消しますか？`)) return
    inFlightRef.current = true
    setBusy(true)
    try {
      const result = await destroyExcludedListing(listing.id)
      if (result.status !== 200) {
        notifications.show({ color: 'red', message: '除外の取り消しに失敗しました' })
        return
      }
      notifications.show({ color: 'green', message: '除外を取り消しました' })
      router.refresh()
    } catch {
      notifications.show({ color: 'red', message: '通信に失敗しました' })
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }

  return (
    <div className='space-y-4'>
      <p className='text-sm opacity-80'>
        収集結果の「除外」で外した出品です。同じ出品は、どの収集設定で集めたものも表示・通知・集計から外れます。
      </p>
      {excludedListings.length === 0 ? (
        <div>除外した出品はまだありません。</div>
      ) : (
        <ul className='space-y-2'>
          {excludedListings.map((listing) => (
            <li key={listing.id} className='flex items-center gap-3'>
              <span className={`relative size-10 shrink-0 overflow-hidden rounded ${listing.thumbnailUrl ? 'bg-white' : 'bg-(--mantine-color-dark-5)'}`}>
                {listing.thumbnailUrl && (
                  <NextImage src={listing.thumbnailUrl} alt='' fill sizes='40px' className='object-contain' />
                )}
              </span>
              <span className='min-w-0 flex-1'>
                {listing.productUrl ? (
                  <Anchor
                    size='sm'
                    className='line-clamp-1'
                    href={listing.productUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    title={label(listing)}
                  >
                    {label(listing)}
                  </Anchor>
                ) : (
                  <span className='line-clamp-1 break-all text-sm'>{label(listing)}</span>
                )}
                <span className='text-xs opacity-60'>{platformName(listing.platform)}</span>
              </span>
              <Button
                variant='subtle'
                size='xs'
                className='shrink-0'
                disabled={busy}
                aria-label={`${label(listing)}の除外を取り消す`}
                onClick={() => restore(listing)}
              >
                取り消す
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
