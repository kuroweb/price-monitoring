import { http } from '@/lib/http-client'

import type { ExcludedListing, ExcludedListingInput, GetExcludedListings } from './types'

const BASE_PATH = '/api/v1/product_monitoring/excluded_listings'

export const getExcludedListings = () => http<GetExcludedListings>(BASE_PATH)
export const createExcludedListing = (input: ExcludedListingInput) =>
  http<ExcludedListing>(BASE_PATH, { method: 'POST', data: input })
export const destroyExcludedListing = (id: number) =>
  http(`${BASE_PATH}/${id}`, { method: 'DELETE' })
