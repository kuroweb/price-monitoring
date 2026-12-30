'use server'

import * as WatchResultsApi from './watchResults'
import * as Api from './watchTargets'

export async function getWatchTargets() {
  return await Api.getWatchTargets()
}

export async function getWatchResults() {
  return await WatchResultsApi.getWatchResults()
}
