import { http } from '@/lib/http-client'

import type { WatchResultList } from './types'

export async function getWatchResults() {
  return http<WatchResultList>('/api/v1/backmarket_monitoring/watch_results', {
    method: 'GET',
  })
}
