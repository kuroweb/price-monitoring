import { http } from '@/lib/http-client'

import type { GetTodayOverview } from './types'

export const getTodayOverview = () =>
  http<GetTodayOverview>('/api/v1/product_monitoring/today_overview')
