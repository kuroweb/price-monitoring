export type WatchResult = {
  listingId: number
  name: string
  description: string | null
  grade: string | null
  price: number
  stock: number
  productUrl: string
  crawledAt: string
}

export type WatchResultSection = {
  watchTargetId: number
  watchTargetName: string
  sellerUrl: string
  watchResults: WatchResult[]
}

export type WatchResultList = {
  watchResultSections: WatchResultSection[]
}

export type WatchTarget = {
  id: number
  name: string
  sellerUrl: string
  merchantId: number | null
  models: string[]
  enabled: boolean
  crawlIntervalMinutes: number
  crawlEnqueuedAt: string | null
  createdAt: string
  updatedAt: string
}

export type WatchTargetList = {
  watchTargets: WatchTarget[]
}

export type CreateWatchTargetData = {
  name: string
  sellerUrl: string
  models: string[]
  enabled: boolean
  crawlIntervalMinutes: number
}

export type UpdateWatchTargetData = CreateWatchTargetData
