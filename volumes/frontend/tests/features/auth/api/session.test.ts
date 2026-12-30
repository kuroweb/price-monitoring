import { beforeEach, describe, expect, it, vi } from 'vitest'

import { destroySession, getCsrfToken } from '@/features/auth/api/session'
import { http } from '@/lib/http-client'

vi.mock('@/lib/http-client', () => ({ http: vi.fn() }))

beforeEach(() => vi.clearAllMocks())

describe('セッションの API', () => {
  it('CSRF トークンを BFF から取得すること', async () => {
    await getCsrfToken()
    expect(http).toHaveBeenCalledWith('/auth/csrf_token', { method: 'GET' })
  })

  it('CSRF トークンを付けてログアウトを送り、移動先を JSON で求めること', async () => {
    await destroySession('token')
    expect(http).toHaveBeenCalledWith('/logout', {
      method: 'DELETE', headers: { 'X-CSRF-Token': 'token', Accept: 'application/json' },
    })
  })
})
