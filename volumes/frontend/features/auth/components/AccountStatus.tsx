'use client'

import { useEffect, useState } from 'react'

import { getCurrentUser, logout } from '@/features/auth/api/actions'
import type { CurrentUser } from '@/features/auth/api/types'
import { useAnchoredPopover } from '@/lib/useAnchoredPopover'

const AccountStatus = () => {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>()
  const { triggerRef, menuRef, menuId, triggerStyle, menuStyle } = useAnchoredPopover('account-menu')

  useEffect(() => {
    getCurrentUser()
      .then(({ data }) => setCurrentUser(data?.currentUser ?? null))
      .catch(() => setCurrentUser(null))
  }, [])

  // 取得前にログインの入口を出すと、ログイン中でも一瞬表示されてしまう
  if (currentUser === undefined) return null

  // popover にすると、メニューの外を押すか Esc で閉じる
  if (currentUser) return (
    <>
      <button ref={triggerRef} type='button' className='btn btn-ghost btn-sm' popoverTarget={menuId} style={triggerStyle}>
        {currentUser.name}
        <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='currentColor' aria-hidden='true' className='size-4'>
          <path fillRule='evenodd' d='M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z' clipRule='evenodd' />
        </svg>
      </button>
      <ul
        ref={menuRef}
        id={menuId}
        popover='auto'
        className='dropdown dropdown-end menu mt-1 w-40 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg'
        style={menuStyle}
      >
        <li><a href='/mypage'>マイページ</a></li>
        <li><form action={logout}><button type='submit'>ログアウト</button></form></li>
      </ul>
    </>
  )

  return (
    <a href='/auth/auth_provider' className='btn btn-ghost btn-sm'>
      ログイン・新規登録
    </a>
  )
}

export default AccountStatus
