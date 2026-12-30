import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { WatchTarget } from '@/features/backmarket-monitoring/api/types'
import { destroyWatchTarget } from '@/features/backmarket-monitoring/api/watchTargets'
import WatchTargetsTable from '@/features/backmarket-monitoring/components/WatchTargetsTable'
import { render } from '@/tests/render'

const { refresh, showNotification } = vi.hoisted(() => ({ refresh: vi.fn(), showNotification: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: showNotification } }))
vi.mock('@/features/backmarket-monitoring/api/watchTargets', () => ({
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
    name: 'Backmarket',
    remove: destroyWatchTarget,
    mount: () => render(<WatchTargetsTable watchTargets={[target]} />),
    target: 'MacBook',
  },
]
beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  vi.restoreAllMocks()
})

it('出品者ページの URL を、全文を title に持つ新しいタブのリンクで表示すること', () => {
  render(<WatchTargetsTable watchTargets={[target]} />)
  const link = screen.getByRole('link', { name: target.sellerUrl })
  expect(link).toHaveAttribute('href', target.sellerUrl)
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  expect(link).toHaveAttribute('title', target.sellerUrl)
})

describe.each(cases)('$name: 削除', ({ remove, mount, target }) => {
  it('対象名を確認し、キャンセルなら削除しないこと', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    mount()
    await userEvent.click(screen.getByRole('button', { name: `${target}の操作` }))
    await userEvent.click(screen.getByRole('menuitem', { name: '削除' }))
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining(target))
    expect(remove).not.toHaveBeenCalled()
  })
  it('確認後は選んだ対象だけを削除すること', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(remove).mockResolvedValueOnce({ data: null, error: null, status: 200 })
    mount()
    await userEvent.click(screen.getByRole('button', { name: `${target}の操作` }))
    await userEvent.click(screen.getByRole('menuitem', { name: '削除' }))
    await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith(1))
  })
  it('処理中の再操作を防ぎ、失敗後に再操作できること', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let reject!: (reason: Error) => void
    vi.mocked(remove).mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail
        }),
    )
    mount()
    await userEvent.click(screen.getByRole('button', { name: `${target}の操作` }))
    await userEvent.click(screen.getByRole('menuitem', { name: '削除' }))
    await userEvent.click(screen.getByRole('button', { name: `${target}の操作` }))
    const button = screen.getByRole('menuitem', { name: '削除' })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(remove).toHaveBeenCalledExactlyOnceWith(1)
    await act(async () => reject(new Error('offline')))
    await waitFor(() => expect(button).toBeEnabled())
    expect(showNotification).toHaveBeenCalledWith(expect.objectContaining({ color: 'red' }))
    expect(refresh).not.toHaveBeenCalled()
  })
  it.each([
    { result: '成功', status: 200, color: 'green' },
    { result: '別の場所で削除済みで失敗', status: 404, color: 'red' },
  ])('$resultしたら、結果を通知して画面を取り直すこと', async ({ status, color }) => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(remove).mockResolvedValueOnce({ data: null, error: null, status })
    mount()
    await userEvent.click(screen.getByRole('button', { name: `${target}の操作` }))
    await userEvent.click(screen.getByRole('menuitem', { name: '削除' }))
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    expect(showNotification).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ color }))
  })
})
