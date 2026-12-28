'use client'

import { useSyncExternalStore } from 'react'

import { ActionIcon, Badge, Box, Card, Center, Flex, Image, Menu, Text } from '@mantine/core'
import NextImage from 'next/image'

import MoreIcon from '@/components/ui/MoreIcon'
import type { CrawlResult } from '@/features/product-monitoring/api/types'
import { platformName } from '@/features/product-monitoring/lib/platform'
import { formatDate, formatDateTime, formatYen, platformColors } from '@/lib/format'

interface Props {
  crawlResult: CrawlResult
  disabled?: boolean
  onExclude?: (item: CrawlResult) => void
  onExcludeSeller?: (item: CrawlResult) => void
  onDelete?: (item: CrawlResult) => void
}

const tabularNums = { fontVariantNumeric: 'tabular-nums' } as const

const dateLabel = (item: CrawlResult) => {
  if (item.soldAt) return `${formatDate(item.soldAt)} に売れた`
  if (item.endsAt) return `${formatDateTime(item.endsAt)} 終了`
  if (item.sold) return '売れた日は未取得'
  return null
}

const NEW_ARRIVAL_MS = 24 * 60 * 60 * 1000

const isNewArrival = (item: CrawlResult) =>
  item.sold === false && Date.now() - Date.parse(item.createdAt) < NEW_ARRIVAL_MS

const subscribe = () => () => {}

export default function CrawlResultCard({
  crawlResult: item,
  disabled,
  onExclude,
  onExcludeSeller,
  onDelete,
}: Props) {
  const date = dateLabel(item)
  // 現在時刻で変わる判定なので、サーバーの HTML には出さず、ブラウザだけで判定する
  const newArrival = useSyncExternalStore(subscribe, () => isNewArrival(item), () => false)
  // 出品者IDが取れていない出品は出品者を照合できないので、項目を出さない
  const excludeSeller = item.sellerId ? onExcludeSeller : undefined

  return (
    <Card component='article' shadow='sm' padding={0} h='100%' withBorder>
      <Card.Section
        component='figure'
        pos='relative'
        m={0}
        bg={item.thumbnailUrl ? 'white' : 'var(--thumbnail-placeholder-color)'}
        style={{ aspectRatio: 1 }}
      >
        <Box
          component='a'
          href={item.productUrl}
          target='_blank'
          rel='noopener noreferrer'
          aria-label={`${item.name}の商品ページを開く`}
          display='block'
          pos='relative'
          w='100%'
          h='100%'
          c='inherit'
          td='none'
        >
          {item.thumbnailUrl ? (
            <Image
              component={NextImage}
              src={item.thumbnailUrl}
              alt=''
              fill
              sizes='(max-width: 640px) 50vw, 240px'
              fit='contain'
              p={8}
              opacity={item.sold ? 0.5 : undefined}
            />
          ) : (
            <Center h='100%' fz='xs' c='dimmed'>
              画像なし
            </Center>
          )}
        </Box>
        <Badge size='sm' color={platformColors[item.platform] ?? 'gray'} pos='absolute' top={8} left={8}>
          {platformName(item.platform)}
        </Badge>
        {item.sold && (
          <Badge size='sm' color='gray' bg='var(--sold-badge-color)' pos='absolute' bottom={8} left={8}>
            売り切れ
          </Badge>
        )}
        {newArrival && (
          <Badge size='sm' color='grape' pos='absolute' bottom={8} left={8}>
            新着
          </Badge>
        )}
        {(onExclude || excludeSeller || onDelete) && (
          <Menu position='bottom-end'>
            <Menu.Target>
              <ActionIcon variant='default' aria-label={`${item.name}の操作`} pos='absolute' top={4} right={4}>
                <MoreIcon />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              {onExclude && (
                <Menu.Item disabled={disabled} onClick={() => onExclude(item)}>
                  除外
                </Menu.Item>
              )}
              {excludeSeller && (
                <Menu.Item disabled={disabled} onClick={() => excludeSeller(item)}>
                  出品者を除外
                </Menu.Item>
              )}
              {onDelete && (
                <Menu.Item color='red' c='red' disabled={disabled} onClick={() => onDelete(item)}>
                  削除
                </Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
        )}
      </Card.Section>
      <Flex
        component='a'
        href={item.productUrl}
        target='_blank'
        rel='noopener noreferrer'
        direction='column'
        flex={1}
        gap={4}
        p='sm'
        c='inherit'
        td='none'
      >
        <Text size='sm' lh='1.25rem' lineClamp={3} mih={60}>
          {item.name}
        </Text>
        <Text size='lg' fw={700} style={tabularNums}>
          {formatYen(item.price)}
        </Text>
        {item.buyoutPrice != null && (
          <Text size='xs' c='dimmed' style={tabularNums}>即決 {formatYen(item.buyoutPrice)}</Text>
        )}
        {date && <Text size='xs' c='dimmed'>{date}</Text>}
      </Flex>
    </Card>
  )
}
