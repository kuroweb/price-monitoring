import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { WatchTarget } from '@/features/backmarket-monitoring/api/types'
import { updateWatchTarget } from '@/features/backmarket-monitoring/api/watchTargets'
import EditWatchTargetButton from '@/features/backmarket-monitoring/components/EditWatchTargetButton'
import { render } from '@/tests/render'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/backmarket-monitoring/api/watchTargets', () => ({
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

  it('保存に失敗した後に一覧を取り直しても、入力した値と理由の文を残すこと', async () => {
    const user = userEvent.setup()
    vi.mocked(updateWatchTarget).mockResolvedValue({
      data: null,
      error: { code: 400, message: '出品者ページの URL の形式で入力してください', details: [] },
      status: 400,
    })
    const { rerender } = render(<EditWatchTargetButton target={target} />)
    await user.click(screen.getByRole('button', { name: '編集' }))
    const fill = async (label: string, value: string) => {
      const input = screen.getByRole('textbox', { name: label })
      await user.clear(input)
      await user.type(input, value)
    }
    await fill('名前', '入力中の名前')
    await fill('出品者ページの URL', 'https://example.com/x')
    await fill('モデル', 'Mac mini')
    await user.selectOptions(screen.getByRole('combobox', { name: '取得間隔' }), '2時間')
    await user.click(screen.getByRole('checkbox', { name: '有効' }))
    await user.click(screen.getByRole('button', { name: '更新' }))
    await screen.findByRole('alert')

    rerender(<EditWatchTargetButton target={{ ...target }} />)

    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('入力中の名前')
    expect(screen.getByRole('textbox', { name: '出品者ページの URL' })).toHaveValue('https://example.com/x')
    expect(screen.getByRole('textbox', { name: 'モデル' })).toHaveValue('Mac mini')
    expect(screen.getByRole('combobox', { name: '取得間隔' })).toHaveValue('120')
    expect(screen.getByRole('checkbox', { name: '有効' })).not.toBeChecked()
    expect(screen.getByRole('alert')).toHaveTextContent('出品者ページの URL の形式で入力してください')
  })

  it('閉じている間に一覧を取り直したら、次に開いたときは新しい値から始めること', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<EditWatchTargetButton target={target} />)
    await user.click(screen.getByRole('button', { name: '編集' }))
    await user.type(screen.getByRole('textbox', { name: '名前' }), ' Pro')
    await user.click(screen.getByRole('button', { name: '閉じる' }))

    rerender(<EditWatchTargetButton target={{ ...target, name: 'MacBook Air' }} />)
    await user.click(screen.getByRole('button', { name: '編集' }))

    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('MacBook Air')
  })
})
