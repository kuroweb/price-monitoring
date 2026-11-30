export type WatchResult = {
  name: string
  price: number | null
  condition: string | null
  memory: string | null
  storage: string | null
  cpu: string | null
  stockStatus: string
  crawledAt: string
}

export type WatchResultSection = {
  watchTargetId: number
  watchTargetName: string
  url: string
  watchResults: WatchResult[]
}

export type WatchResultList = {
  watchResultSections: WatchResultSection[]
}
export type WatchTarget = {
  id: number
  name: string
  url: string
  enabled: boolean
  createdAt: string
  updatedAt: string
}
export type WatchTargetList = {
  watchTargets: WatchTarget[]
}

export type CreateWatchTargetData = {
  name: string
  url: string
  enabled: boolean
}

export type UpdateWatchTargetData = {
  name: string
  url: string
  enabled: boolean
}
