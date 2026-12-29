import { http } from '@/lib/http-client'

import type { CurrentUserResponse } from './types'

// ブラウザは Cookie を自動で送るので、cookie はサーバーから呼ぶときだけ渡す
export async function getCurrentUser(cookie?: string) {
  return http<CurrentUserResponse>('/api/v1/current_user', {
    method: 'GET',
    headers: cookie === undefined ? undefined : { Cookie: cookie },
  })
}
