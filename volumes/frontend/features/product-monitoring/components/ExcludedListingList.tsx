'use client'

import { useRef, useState } from 'react'

import { Anchor, Box, Button, Flex, Image, Paper, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import NextImage from 'next/image'
import { useRouter } from 'next/navigation'

import { destroyExcludedListing } from '@/features/product-monitoring/api/excludedListings'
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
    <Stack gap='md'>
      <Text size='sm' c='dimmed'>
        収集結果の「除外」で外した出品です。同じ出品は、どの収集設定で集めたものも表示・通知・集計から外れます。
      </Text>
      {excludedListings.length === 0 ? (
        <Text>除外した出品はまだありません。</Text>
      ) : (
        <Flex component='ul' direction='column' gap='xs' m={0} p={0} style={{ listStyle: 'none' }}>
          {excludedListings.map((listing) => (
            <Flex key={listing.id} component='li' align='center' gap='sm'>
              <Paper
                component='span'
                pos='relative'
                w={40}
                h={40}
                flex='none'
                radius='sm'
                bg={listing.thumbnailUrl ? 'white' : 'var(--thumbnail-placeholder-color)'}
                style={{ overflow: 'hidden' }}
              >
                {listing.thumbnailUrl && (
                  <Image component={NextImage} src={listing.thumbnailUrl} alt='' fill sizes='40px' fit='contain' />
                )}
              </Paper>
              <Box miw={0} flex={1}>
                {listing.productUrl ? (
                  <Anchor
                    size='sm'
                    lineClamp={1}
                    href={listing.productUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    title={label(listing)}
                  >
                    {label(listing)}
                  </Anchor>
                ) : (
                  <Text size='sm' lineClamp={1} style={{ wordBreak: 'break-all' }}>
                    {label(listing)}
                  </Text>
                )}
                <Text size='xs' c='dimmed'>{platformName(listing.platform)}</Text>
              </Box>
              <Button
                variant='subtle'
                size='xs'
                flex='none'
                disabled={busy}
                aria-label={`${label(listing)}の除外を取り消す`}
                onClick={() => restore(listing)}
              >
                取り消す
              </Button>
            </Flex>
          ))}
        </Flex>
      )}
    </Stack>
  )
}
