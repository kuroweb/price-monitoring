import type { ReactNode } from 'react'

import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Page from '@/app/mypage/page'
import { getCurrentUser } from '@/features/auth/api/currentUser'
import { render } from '@/tests/render'

vi.mock('next/headers', () => ({ cookies: async () => ({ toString: () => 'session=123' }) }))
vi.mock('@/components/layouts/Layout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('@/features/auth/api/currentUser', () => ({ getCurrentUser: vi.fn() }))

beforeEach(() => vi.resetAllMocks())

describe('マイページ', () => {
  it('ブラウザの Cookie を渡して取得したユーザーを表示すること', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      data: { currentUser: { name: '会員', email: 'member@example.com' } }, error: null, status: 200,
    })
    render(await Page())

    expect(getCurrentUser).toHaveBeenCalledExactlyOnceWith('session=123')
    expect(screen.getByText('会員')).toBeInTheDocument()
  })

  it('ユーザー情報を取得できなければ、例外にすること', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      data: null, error: { code: 503, message: 'Internal Server Error.', details: [] }, status: 503,
    })

    await expect(Page()).rejects.toThrow('ユーザー情報を取得できませんでした')
  })
})
