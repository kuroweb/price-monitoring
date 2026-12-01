import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createWatchTarget,
  destroyWatchTarget,
  updateWatchTarget,
} from '@/features/backmarket-monitoring/api/actions'
import { http } from '@/lib/http-client'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/http-client', () => ({ http: vi.fn() }))

const success = { data: null, error: null, status: 200 }

beforeEach(() => {
  vi.mocked(http).mockReset()
  vi.mocked(http).mockResolvedValue(success)
})

describe('Server Action から API と再検証への連携', () => {
  it('収集設定を作成して収集結果と収集設定の画面を再検証すること', async () => {
    const data = {
      name: 'Likewize',
      sellerUrl:
        'https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc',
      models: ['mac studio'],
      enabled: true,
      crawlIntervalMinutes: 10,
    }
    expect(await createWatchTarget(data)).toBe(success)
    expect(http).toHaveBeenCalledWith('/api/v1/backmarket_monitoring/watch_targets', {
      method: 'POST',
      data,
    })
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([
      ['/backmarket-monitoring/watch-targets', 'page'],
      ['/backmarket-monitoring', 'page'],
    ])
  })

  it('収集設定の無効化は PUT で送り、収集結果と収集設定の画面を再検証すること', async () => {
    const data = {
      name: 'Likewize',
      sellerUrl:
        'https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc',
      models: ['mac studio'],
      enabled: false,
      crawlIntervalMinutes: 10,
    }
    await updateWatchTarget(3, data)
    expect(http).toHaveBeenCalledWith('/api/v1/backmarket_monitoring/watch_targets/3', {
      method: 'PUT',
      data,
    })
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([
      ['/backmarket-monitoring/watch-targets', 'page'],
      ['/backmarket-monitoring', 'page'],
    ])
  })

  it('収集設定削除後に収集結果と収集設定の画面を再検証すること', async () => {
    await destroyWatchTarget(3)
    expect(http).toHaveBeenCalledWith('/api/v1/backmarket_monitoring/watch_targets/3', {
      method: 'DELETE',
    })
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([
      ['/backmarket-monitoring/watch-targets', 'page'],
      ['/backmarket-monitoring', 'page'],
    ])
  })

  it('入力エラーを UI が判断できるようそのまま返すこと', async () => {
    const failure = {
      data: null,
      status: 422,
      error: { code: 422, message: '名前が必要です', details: [] },
    }
    vi.mocked(http).mockResolvedValue(failure)
    expect(
      await createWatchTarget({
        name: '',
        sellerUrl: '',
        models: [],
        enabled: true,
        crawlIntervalMinutes: 10,
      }),
    ).toBe(failure)
  })

  it('API 呼び出しが例外になった場合は再検証せず例外を伝えること', async () => {
    vi.mocked(http).mockRejectedValue(new Error('unexpected'))
    await expect(destroyWatchTarget(3)).rejects.toThrow('unexpected')
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
