import type { KeyboardEvent } from 'react'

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

// メニューはフォーカスがある間だけ開くので、Esc ではフォーカスを外して閉じる
const closeOnEscape = (event: KeyboardEvent<HTMLButtonElement>) => {
  if (event.key === 'Escape') event.currentTarget.blur()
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
    <article className='card h-full overflow-hidden bg-base-100 shadow-md'>
      {/* 狭いカードでは「…」メニューが画像より縦に長いので、画像の枠で切らずカードの枠まで出す */}
      <figure className={`relative aspect-square overflow-visible ${search && !item.thumbnailUrl ? 'bg-base-300' : 'bg-white'}`}>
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
            <span className={`flex h-full items-center justify-center text-xs ${search ? 'text-base-content/65' : 'bg-base-200 opacity-60'}`}>
              画像なし
            </span>
          )}
        </a>
        <span
          className={`badge badge-sm absolute top-2 left-2 border-0 text-black ${platformColors[item.platform] ?? 'badge-neutral'}`}
        >
          {platformName(item.platform)}
        </span>
        {item.sold && (
          <span className='badge badge-sm badge-neutral absolute bottom-2 left-2 font-semibold'>
            売り切れ
          </span>
        )}
        {(onExclude || excludeSeller || onDelete) && (
          <div className='dropdown dropdown-bottom dropdown-end absolute top-1 right-1'>
            <button
              type='button'
              aria-label={`${item.name}の操作`}
              className='btn btn-square btn-ghost btn-sm bg-base-100/80'
              onKeyDown={closeOnEscape}
            >
              <MoreIcon />
            </button>
            <ul className='menu dropdown-content invisible pointer-events-none [.dropdown:focus-within_&]:visible [.dropdown:focus-within_&]:pointer-events-auto z-1 w-max rounded-box border border-base-300 bg-base-100 p-2 shadow-lg'>
              {onExclude && (
                <li>
                  <button type='button' disabled={disabled} onKeyDown={closeOnEscape} onClick={() => onExclude(item)}>
                    除外
                  </button>
                </li>
              )}
              {excludeSeller && (
                <li>
                  <button type='button' disabled={disabled} onKeyDown={closeOnEscape} onClick={() => excludeSeller(item)}>
                    出品者を除外
                  </button>
                </li>
              )}
              {onDelete && (
                <li>
                  <button
                    type='button'
                    className='text-error'
                    disabled={disabled}
                    onKeyDown={closeOnEscape}
                    onClick={() => onDelete(item)}
                  >
                    削除
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}
      </figure>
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
    </article>
  )
}
