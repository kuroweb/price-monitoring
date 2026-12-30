import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createWatchTarget,
  destroyWatchTarget,
  updateWatchTarget,
} from '@/features/backmarket-monitoring/api/watchTargets'
import { http } from '@/lib/http-client'

vi.mock('@/lib/http-client', () => ({ http: vi.fn() }))

const success = { data: null, error: null, status: 200 }
const data = {
  name: 'Likewize',
  sellerUrl:
    'https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc',
  models: ['mac studio'],
  enabled: false,
  crawlIntervalMinutes: 10,
}

beforeEach(() => {
  vi.mocked(http).mockReset()
  vi.mocked(http).mockResolvedValue(success)
})

describe('収集設定の API', () => {
  it('作成は POST で送ること', async () => {
    expect(await createWatchTarget(data)).toBe(success)
    expect(http).toHaveBeenCalledExactlyOnceWith('/api/v1/backmarket_monitoring/watch_targets', {
      method: 'POST',
      data,
    })
  })

  it('更新は対象の ID へ PUT で送ること', async () => {
    expect(await updateWatchTarget(3, data)).toBe(success)
    expect(http).toHaveBeenCalledExactlyOnceWith('/api/v1/backmarket_monitoring/watch_targets/3', {
      method: 'PUT',
      data,
    })
  })

  it('削除は対象の ID へ DELETE で送ること', async () => {
    expect(await destroyWatchTarget(3)).toBe(success)
    expect(http).toHaveBeenCalledExactlyOnceWith('/api/v1/backmarket_monitoring/watch_targets/3', {
      method: 'DELETE',
    })
  })
})
