import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import WatchTargetsTable from '@/features/backmarket-monitoring/components/WatchTargetsTable'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/features/backmarket-monitoring/api/actions', () => ({
  getWatchResults: vi.fn(),
  getWatchTargets: vi.fn(),
  createWatchTarget: vi.fn(),
  updateWatchTarget: vi.fn(),
  destroyWatchTarget: vi.fn(),
}))

describe('一覧の空状態', () => {
  it('Backmarket監視対象なしの場合は追加ボタンと案内を表示すること', () => {
    render(<WatchTargetsTable watchTargets={[]} />)
    expect(
      screen.getByText('監視対象はまだありません。「監視対象を追加」から登録してください。'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '監視対象を追加' })).toBeEnabled()
  })
})
