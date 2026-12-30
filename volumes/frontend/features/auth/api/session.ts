import { http } from '@/lib/http-client'

import type { CsrfTokenResponse, LogoutResponse } from './types'

export async function getCsrfToken() {
  return http<CsrfTokenResponse>('/auth/csrf_token', {
    method: 'GET',
  })
}

export async function destroySession(csrfToken: string) {
  return http<LogoutResponse>('/logout', {
    method: 'DELETE',
    headers: { 'X-CSRF-Token': csrfToken, Accept: 'application/json' },
  })
}
