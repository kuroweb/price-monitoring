'use client'

import { ActionIcon, Badge, Card, Center, Menu } from '@mantine/core'
import NextImage from 'next/image'

import MoreIcon from '@/components/ui/MoreIcon'
import type { CrawlResult } from '@/features/product-monitoring/api/types'
import { platformName } from '@/features/product-monitoring/lib/platform'
import { formatDate, formatYen, platformColors } from '@/lib/format'

interface Props {
  crawlResult: CrawlResult
  variant?: 'search'
  disabled?: boolean
  onExclude?: (item: CrawlResult) => void
  onExcludeSeller?: (item: CrawlResult) => void
  onDelete?: (item: CrawlResult) => void
}

const dateLabel = (item: CrawlResult) => {
  if (item.soldAt) return `${formatDate(item.soldAt)} に売れた`
  if (item.endsAt) return `${formatDate(item.endsAt)} 終了`
  if (item.sold) return '売れた日は未取得'
  return null
}

export default function CrawlResultCard({
  crawlResult: item,
  variant,
  disabled,
  onExclude,
  onExcludeSeller,
  onDelete,
}: Props) {
  const date = dateLabel(item)
  // 出品者IDが取れていない出品は出品者を照合できないので、項目を出さない
  const excludeSeller = item.sellerId ? onExcludeSeller : undefined
  const search = variant === 'search'

  return (
    <Card component='article' shadow='sm' padding={0} h='100%'>
      <Card.Section component='figure' pos='relative' className='aspect-square' bg={search && !item.thumbnailUrl ? 'dark.5' : 'white'}>
        <a
          href={item.productUrl}
          target='_blank'
          rel='noopener noreferrer'
          aria-label={`${item.name}の商品ページを開く`}
          className='relative block h-full w-full'
        >
          {item.thumbnailUrl ? (
            <NextImage
              src={item.thumbnailUrl}
              alt=''
              fill
              sizes='(max-width: 640px) 50vw, 240px'
              className={`object-contain p-2 ${item.sold ? 'opacity-50' : ''}`}
            />
          ) : (
            <Center h='100%' fz='xs' c='dimmed' bg={search ? undefined : 'dark.6'}>
              画像なし
            </Center>
          )}
        </a>
        <Badge size='sm' color={platformColors[item.platform] ?? 'gray'} pos='absolute' top={8} left={8}>
          {platformName(item.platform)}
        </Badge>
        {item.sold && (
          <Badge size='sm' color='gray' pos='absolute' bottom={8} left={8}>
            売り切れ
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
                <Menu.Item color='red' disabled={disabled} onClick={() => onDelete(item)}>
                  削除
                </Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
        )}
      </Card.Section>
      <a
        href={item.productUrl}
        target='_blank'
        rel='noopener noreferrer'
        className='flex flex-1 flex-col gap-1 p-3'
      >
        <p className={`line-clamp-3 min-h-15 text-sm leading-5 ${search ? 'flex-none' : ''}`}>{item.name}</p>
        <p className={`text-lg font-bold tabular-nums ${search ? 'flex-none' : 'mt-auto'}`}>{formatYen(item.price)}</p>
        {item.buyoutPrice != null && (
          <p className='text-xs tabular-nums opacity-70'>即決 {formatYen(item.buyoutPrice)}</p>
        )}
        {date && <p className='text-xs opacity-60'>{date}</p>}
      </a>
    </Card>
  )
}
