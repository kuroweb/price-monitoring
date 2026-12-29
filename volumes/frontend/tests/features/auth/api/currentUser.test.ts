import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getCurrentUser } from '@/features/auth/api/currentUser'
import { http } from '@/lib/http-client'

vi.mock('@/lib/http-client', () => ({ http: vi.fn() }))

beforeEach(() => vi.clearAllMocks())

describe('getCurrentUser', () => {
  it('サーバーから呼ぶときは、渡した Cookie を BFF に送ること', async () => {
    await getCurrentUser('session=123')
    expect(http).toHaveBeenCalledWith('/api/v1/current_user', { method: 'GET', headers: { Cookie: 'session=123' } })
  })

  it('ブラウザから呼ぶときは、Cookie のヘッダーを付けないこと', async () => {
    await getCurrentUser()
    expect(http).toHaveBeenCalledWith('/api/v1/current_user', { method: 'GET', headers: undefined })
  })
})
