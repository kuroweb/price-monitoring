import { http } from '@/lib/http-client'

import type { WatchTargetList, CreateWatchTargetData, UpdateWatchTargetData } from './types'
import type { WatchTarget } from './types'

export async function getWatchTargets() {
  return http<WatchTargetList>('/api/v1/backmarket_monitoring/watch_targets', {
    method: 'GET',
  })
}

export async function createWatchTarget(data: CreateWatchTargetData) {
  return http<WatchTarget>('/api/v1/backmarket_monitoring/watch_targets', {
    method: 'POST',
    data,
  })
}

export async function updateWatchTarget(watchTargetId: number, data: UpdateWatchTargetData) {
  return http<WatchTarget>(`/api/v1/backmarket_monitoring/watch_targets/${watchTargetId}`, {
    method: 'PUT',
    data,
  })
}

export async function destroyWatchTarget(watchTargetId: number) {
  return http(`/api/v1/backmarket_monitoring/watch_targets/${watchTargetId}`, {
    method: 'DELETE',
  })
}
