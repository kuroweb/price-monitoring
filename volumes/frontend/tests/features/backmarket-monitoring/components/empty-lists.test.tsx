import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import WatchTargetsTable from '@/features/backmarket-monitoring/components/WatchTargetsTable'
import { render } from '@/tests/render'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/features/backmarket-monitoring/api/actions', () => ({
  getWatchResults: vi.fn(),
  getWatchTargets: vi.fn(),
  createWatchTarget: vi.fn(),
  updateWatchTarget: vi.fn(),
  destroyWatchTarget: vi.fn(),
}))

describe('一覧の空状態', () => {
  it('Backmarket収集設定なしの場合は追加の案内を表示すること', () => {
    render(<WatchTargetsTable watchTargets={[]} />)
    expect(
      screen.getByText('収集設定はまだありません。「収集設定を追加」から登録してください。'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
