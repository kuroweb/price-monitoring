'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { Box, Button, Flex, NativeSelect, Stack, Table, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import { createExcludedSeller, destroyExcludedSeller } from '@/features/product-monitoring/api/excludedSellers'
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
    <Stack gap='md'>
      <Text size='sm' c='dimmed'>
        サイトの出品者IDと完全に一致する出品を、表示・通知・集計から外します。出品者IDが分からない出品は外れません。
      </Text>
      <form onSubmit={submit}>
        <Flex direction={{ base: 'column', sm: 'row' }} align={{ base: 'stretch', sm: 'flex-end' }} gap='xs'>
          <NativeSelect
            label='サイト'
            value={platform}
            disabled={busy}
            onChange={(event) => setPlatform(event.currentTarget.value)}
            data={PLATFORMS.map((value) => ({ value, label: platformName(value) }))}
          />
          <TextInput
            label='出品者ID'
            flex={1}
            miw={0}
            value={sellerId}
            disabled={busy}
            maxLength={255}
            required
            withAsterisk={false}
            onChange={(event) => setSellerId(event.currentTarget.value)}
          />
          <Button type='submit' disabled={busy || sellerId.trim() === ''}>
            登録
          </Button>
        </Flex>
      </form>
      {excludedSellers.length === 0 ? (
        <Text>除外する出品者はまだありません。</Text>
      ) : (
        <Box style={{ overflowX: 'auto' }}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>サイト</Table.Th>
                <Table.Th>出品者ID</Table.Th>
                <Table.Th>操作</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {excludedSellers.map((seller) => (
                <Table.Tr key={seller.id}>
                  <Table.Td style={{ whiteSpace: 'nowrap' }}>{platformName(seller.platform)}</Table.Td>
                  <Table.Td style={{ wordBreak: 'break-all' }}>{seller.sellerId}</Table.Td>
                  <Table.Td w='calc(100% / 12)'>
                    <Button
                      variant='subtle'
                      size='xs'
                      disabled={busy}
                      aria-label={`${platformName(seller.platform)}の出品者「${seller.sellerId}」の除外を解除する`}
                      onClick={() => release(seller)}
                    >
                      解除
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Box>
      )}
    </Stack>
  )
}
