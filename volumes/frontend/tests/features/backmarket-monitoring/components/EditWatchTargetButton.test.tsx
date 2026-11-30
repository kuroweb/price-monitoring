import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { updateWatchTarget } from '@/features/backmarket-monitoring/api/actions'
import type { WatchTarget } from '@/features/backmarket-monitoring/api/types'
import EditWatchTargetButton from '@/features/backmarket-monitoring/components/EditWatchTargetButton'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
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
  url: 'https://example.test/macbook',
  enabled: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

describe('EditWatchTargetButton', () => {
  it('結果画面から監視対象の編集モーダルを開き、保存すると閉じること', async () => {
    const user = userEvent.setup()
    vi.mocked(updateWatchTarget).mockResolvedValue({
      data: null,
      error: null,
      status: 200,
    })
    const { container } = render(<EditWatchTargetButton target={target} />)
    const toggle = container.querySelector<HTMLInputElement>('.modal-toggle')
    expect(toggle).not.toBeChecked()

    await user.click(screen.getByRole('button', { name: '編集' }))

    expect(toggle).toBeChecked()
    expect(within(screen.getByRole('group', { name: '名前' })).getByRole('textbox')).toHaveValue(
      'MacBook',
    )

    await user.click(screen.getByRole('button', { name: '更新' }))

    await waitFor(() => expect(toggle).not.toBeChecked())
    expect(updateWatchTarget).toHaveBeenCalledExactlyOnceWith(3, {
      name: 'MacBook',
      url: target.url,
      enabled: true,
    })
  })
})
