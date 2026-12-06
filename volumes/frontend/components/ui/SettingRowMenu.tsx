'use client'

import { useAnchoredPopover } from '@/lib/useAnchoredPopover'

import MoreIcon from './MoreIcon'

interface Props {
  name: string
  deleting: boolean
  onEdit: () => void
  onDuplicate?: () => void
  onDestroy: () => void
}

export default function SettingRowMenu({ name, deleting, onEdit, onDuplicate, onDestroy }: Props) {
  const { triggerRef, menuRef, menuId, triggerStyle, menuStyle, hideMenu } = useAnchoredPopover('setting-row-menu')

  const select = (action: () => void) => () => {
    hideMenu()
    action()
  }

  // 表の横スクロール領域などで切れないよう、popover で最上位に出してボタンの位置に合わせる
  return (
    <>
      <button
        ref={triggerRef}
        type='button'
        aria-label={`${name}の操作`}
        className='btn btn-square btn-md'
        popoverTarget={menuId}
        style={triggerStyle}
      >
        <MoreIcon />
      </button>
      <ul
        ref={menuRef}
        id={menuId}
        popover='auto'
        className='dropdown dropdown-end menu mt-1 w-32 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg [position-try-fallbacks:flip-block] max-sm:w-20'
        style={menuStyle}
      >
        <li>
          <button type='button' onClick={select(onEdit)}>
            編集
          </button>
        </li>
        {onDuplicate && (
          <li>
            <button type='button' onClick={select(onDuplicate)}>
              複製
            </button>
          </li>
        )}
        <li>
          <button type='button' className='text-error' disabled={deleting} onClick={select(onDestroy)}>
            削除
          </button>
        </li>
      </ul>
    </>
  )
}
