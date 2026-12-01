'use server'

import { revalidatePaths } from '@/lib/revalidate-paths'

import * as WatchResultsApi from './watchResults'
import * as Api from './watchTargets'

import type { CreateWatchTargetData, UpdateWatchTargetData } from './types'

export async function getWatchTargets() {
  return await Api.getWatchTargets()
}

export async function createWatchTarget(data: CreateWatchTargetData) {
  const result = await Api.createWatchTarget(data)
  revalidatePaths([
    ['/backmarket-monitoring/watch-targets', 'page'],
    ['/backmarket-monitoring', 'page'],
  ])
  return result
}

export async function updateWatchTarget(watchTargetId: number, data: UpdateWatchTargetData) {
  const result = await Api.updateWatchTarget(watchTargetId, data)
  revalidatePaths([
    ['/backmarket-monitoring/watch-targets', 'page'],
    ['/backmarket-monitoring', 'page'],
  ])
  return result
}

export async function destroyWatchTarget(watchTargetId: number) {
  const result = await Api.destroyWatchTarget(watchTargetId)
  revalidatePaths([
    ['/backmarket-monitoring/watch-targets', 'page'],
    ['/backmarket-monitoring', 'page'],
  ])
  return result
}

export async function getWatchResults() {
  return await WatchResultsApi.getWatchResults()
}
