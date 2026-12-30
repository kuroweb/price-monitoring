import { Component, type ReactNode } from 'react'

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getCurrentUser } from '@/features/auth/api/currentUser'
import { destroySession, getCsrfToken } from '@/features/auth/api/session'
import AccountStatus from '@/features/auth/components/AccountStatus'
import { render } from '@/tests/render'

vi.mock('@/features/auth/api/currentUser', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/features/auth/api/session', () => ({ getCsrfToken: vi.fn(), destroySession: vi.fn() }))

beforeEach(() => {
  vi.mocked(getCurrentUser).mockReset()
  vi.mocked(getCsrfToken).mockReset()
  vi.mocked(destroySession).mockReset()
})

describe('AccountStatus', () => {
  it('ログイン中はユーザー名を表示し、ログインの入口を出さないこと', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      data: { currentUser: { name: '会員', email: 'member@example.com' } },
      error: null,
      status: 200,
    })
    render(<AccountStatus />)

    expect(await screen.findByText('会員')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'ログイン・新規登録' })).toBeNull()
  })

  it('未ログインならログインと新規登録の入口へ遷移できること', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ data: { currentUser: null }, error: null, status: 200 })
    render(<AccountStatus />)

    expect(await screen.findByRole('link', { name: 'ログイン・新規登録' })).toHaveAttribute(
      'href',
      '/auth/auth_provider',
    )
  })

  it('名前からマイページとログアウトのメニューを開けること', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ data: { currentUser: { name: '会員', email: 'member@example.com' } }, error: null, status: 200 })
    render(<AccountStatus />)
    await userEvent.click(await screen.findByText('会員'))
    expect(screen.getByRole('menuitem', { name: 'マイページ' })).toHaveAttribute('href', '/mypage')
    expect(screen.getByRole('menuitem', { name: 'ログアウト' })).toBeInTheDocument()
  })

  it('ログイン状態を取得できなければログインの入口を表示すること', async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new Error('Failed to fetch'))
    render(<AccountStatus />)

    expect(await screen.findByRole('link', { name: 'ログイン・新規登録' })).toBeInTheDocument()
  })
})

describe('ログアウト', () => {
  class ErrorBoundary extends Component<{ children: ReactNode }, { message?: string }> {
    state: { message?: string } = {}
    static getDerivedStateFromError(error: Error) {
      return { message: error.message }
    }
    render() {
      return this.state.message ? <p>エラー画面：{this.state.message}</p> : this.props.children
    }
  }

  const assign = vi.fn()

  const clickLogout = async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      data: { currentUser: { name: '会員', email: 'member@example.com' } }, error: null, status: 200,
    })
    render(<ErrorBoundary><AccountStatus /></ErrorBoundary>)
    await userEvent.click(await screen.findByText('会員'))
    await userEvent.click(screen.getByRole('menuitem', { name: 'ログアウト' }))
  }

  beforeEach(() => {
    assign.mockReset()
    vi.stubGlobal('location', { assign })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('取得した CSRF トークンでログアウトし、BFF が返した Provider のログアウトへ移すこと', async () => {
    vi.mocked(getCsrfToken).mockResolvedValue({ data: { csrfToken: 'token' }, error: null, status: 200 })
    vi.mocked(destroySession).mockResolvedValue({
      data: { logoutUrl: 'https://provider.example.test/oauth/logout' }, error: null, status: 200,
    })
    await clickLogout()

    await waitFor(() => expect(assign).toHaveBeenCalledExactlyOnceWith('https://provider.example.test/oauth/logout'))
    expect(destroySession).toHaveBeenCalledExactlyOnceWith('token')
  })

  it('CSRF トークンを取得できなければ、ログアウトを送らずにエラー画面を出すこと', async () => {
    vi.mocked(getCsrfToken).mockResolvedValue({
      data: null, error: { code: 500, message: 'error', details: [] }, status: 500,
    })
    await clickLogout()

    expect(await screen.findByText('エラー画面：ログアウトできませんでした')).toBeInTheDocument()
    expect(destroySession).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()
  })

  it('ログアウトを拒まれたら、移動せずにエラー画面を出すこと', async () => {
    vi.mocked(getCsrfToken).mockResolvedValue({ data: { csrfToken: 'token' }, error: null, status: 200 })
    vi.mocked(destroySession).mockResolvedValue({
      data: null, error: { code: 422, message: 'Request failed.', details: [] }, status: 422,
    })
    await clickLogout()

    expect(await screen.findByText('エラー画面：ログアウトできませんでした')).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })

  it('BFF に接続できなければ、エラー画面を出すこと', async () => {
    vi.mocked(getCsrfToken).mockRejectedValue(new Error('API に接続できませんでした'))
    await clickLogout()

    expect(await screen.findByText('エラー画面：API に接続できませんでした')).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })
})
