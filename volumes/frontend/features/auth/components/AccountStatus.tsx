'use client'

import { useEffect, useState } from 'react'

import { Button, Menu, Text } from '@mantine/core'

import { logout } from '@/features/auth/api/actions'
import { getCurrentUser } from '@/features/auth/api/currentUser'
import type { CurrentUser } from '@/features/auth/api/types'

const AccountStatus = () => {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>()

  useEffect(() => {
    getCurrentUser()
      .then(({ data }) => setCurrentUser(data?.currentUser ?? null))
      .catch(() => setCurrentUser(null))
  }, [])

  // 取得前にログインの入口を出すと、ログイン中でも一瞬表示されてしまう
  if (currentUser === undefined) return null

  if (currentUser) return (
    <Menu position='bottom-end'>
      <Menu.Target>
        <Button
          variant='subtle'
          size='sm'
          rightSection={
            <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='currentColor' aria-hidden='true' width={16} height={16}>
              <path fillRule='evenodd' d='M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z' clipRule='evenodd' />
            </svg>
          }
        >
          <Text inherit truncate lh={1.5}>{currentUser.name}</Text>
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item component='a' href='/mypage'>マイページ</Menu.Item>
        <form action={logout}>
          <Menu.Item type='submit'>ログアウト</Menu.Item>
        </form>
      </Menu.Dropdown>
    </Menu>
  )

  return (
    <Button component='a' href='/auth/auth_provider' variant='subtle' size='sm' px={{ base: 8, sm: 18 }} fz={{ base: 'xs', sm: 'sm' }}>
      ログイン・新規登録
    </Button>
  )
}

export default AccountStatus
