import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createWatchTarget, updateWatchTarget } from '@/features/backmarket-monitoring/api/actions'
import type { WatchTarget } from '@/features/backmarket-monitoring/api/types'
import WatchTargetFormModal from '@/features/backmarket-monitoring/components/WatchTargetFormModal'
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
const target = {
  id: 1,
  name: 'MacBook',
  sellerUrl:
    'https://www.backmarket.co.jp/ja-jp/s/likewize-japan-k-k/552993de-16e0-4dc0-b8b9-948d2527e8bc',
  merchantId: null,
  models: ['mac studio'],
  enabled: true,
  crawlIntervalMinutes: 60,
  crawlEnqueuedAt: null,
} as WatchTarget
const cases = [
  {
    name: 'Backmarket作成',
    save: createWatchTarget,
    label: '登録',
    pending: '保存中…',
    mount: () => <WatchTargetFormModal isOpen mode='create' target={target} onClose={vi.fn()} />,
  },
  {
    name: 'Backmarket更新',
    save: updateWatchTarget,
    label: '更新',
    pending: '保存中…',
    mount: () => <WatchTargetFormModal isOpen mode='edit' target={target} onClose={vi.fn()} />,
  },
]
beforeEach(() => {
  vi.clearAllMocks()
})
describe.each(cases)('$name: 送信中', ({ save, label, pending, mount, name }) => {
  it('処理中は再送信できず、失敗後は入力を維持して再試行できること', async () => {
    let reject!: (error: Error) => void
    vi.mocked(save).mockImplementationOnce(
      () =>
        new Promise<never>((_, fail) => {
          reject = fail
        }),
    )
    render(mount())
    if (name === 'カテゴリ作成') await userEvent.type(screen.getByRole('textbox'), 'PC')
    await userEvent.click(screen.getByRole('button', { name: label }))
    const button = await screen.findByRole('button', { name: pending })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(save).toHaveBeenCalledOnce()
    await act(async () => reject(new Error('offline')))
    await waitFor(() => expect(screen.getByRole('button', { name: label })).toBeEnabled())
    expect(
      screen.getByDisplayValue(name.startsWith('カテゴリ') ? 'PC' : 'MacBook'),
    ).toBeInTheDocument()
  })
})
