import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import MyPage from '@/features/auth/components/MyPage'
import { render } from '@/tests/render'

describe('MyPage', () => {
  it('ログイン中の名前とメールアドレスを表示すること', () => {
    render(<MyPage currentUser={{ name: '会員', email: 'member@example.com' }} />)
    expect(screen.getByText('会員')).toBeInTheDocument()
    expect(screen.getByText('member@example.com')).toBeInTheDocument()
  })

  it('未ログイン時にログインの入口を表示すること', () => {
    render(<MyPage currentUser={null} />)
    expect(screen.getByRole('link', { name: 'ログイン・新規登録' })).toHaveAttribute('href', '/auth/auth_provider')
  })
})
