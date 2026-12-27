import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { updateWatchTarget } from '@/features/backmarket-monitoring/api/actions'
import type { WatchTarget } from '@/features/backmarket-monitoring/api/types'
import EditWatchTargetButton from '@/features/backmarket-monitoring/components/EditWatchTargetButton'
import { render } from '@/tests/render'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/backmarket-monitoring/api/actions', () => ({
  getWatchResults: vi.fn(),
  getWatchTargets: vi.fn(),
  createWatchTarget: vi.fn(),
  updateWatchTarget: vi.fn(),
  destroyWatchTarget: vi.fn(),
}))

const target: WatchTarget = {
  id: 3,
  name: 'MacBook',
  sellerUrl:
    'https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc',
  merchantId: null,
  models: ['mac studio'],
  enabled: true,
  crawlIntervalMinutes: 60,
  crawlEnqueuedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

describe('EditWatchTargetButton', () => {
  it('結果画面から収集設定の編集モーダルを開き、保存すると閉じること', async () => {
    const user = userEvent.setup()
    vi.mocked(updateWatchTarget).mockResolvedValue({
      data: null,
      error: null,
      status: 200,
    })
    render(<EditWatchTargetButton target={target} />)
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.click(screen.getByRole('button', { name: '編集' }))

    expect(screen.getByRole('dialog', { name: '収集設定を更新' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('MacBook')

    await user.click(screen.getByRole('button', { name: '更新' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(updateWatchTarget).toHaveBeenCalledExactlyOnceWith(3, {
      name: 'MacBook',
      sellerUrl: target.sellerUrl,
      models: ['mac studio'],
      enabled: true,
      crawlIntervalMinutes: 60,
    })
  })
})
