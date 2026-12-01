import type { ApiSchema } from '@/lib/api-schema'

export type WatchResult = ApiSchema<'BackmarketMonitoring.WatchResult'>

export type WatchResultSection = ApiSchema<'BackmarketMonitoring.WatchResultSection'>

export type WatchResultList = ApiSchema<'BackmarketMonitoring.WatchResultList'>

export type WatchTarget = ApiSchema<'BackmarketMonitoring.WatchTarget'>

export type WatchTargetList = ApiSchema<'BackmarketMonitoring.WatchTargetList'>

export type CreateWatchTargetData = ApiSchema<'BackmarketMonitoring.CreateWatchTargetRequest'>

export type UpdateWatchTargetData = ApiSchema<'BackmarketMonitoring.UpdateWatchTargetRequest'>
