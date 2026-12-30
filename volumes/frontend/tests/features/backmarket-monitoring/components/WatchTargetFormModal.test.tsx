import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { WatchTarget } from '@/features/backmarket-monitoring/api/types'
import { createWatchTarget, updateWatchTarget } from '@/features/backmarket-monitoring/api/watchTargets'
import WatchTargetFormModal from '@/features/backmarket-monitoring/components/WatchTargetFormModal'
import { render } from '@/tests/render'

const { refresh, showNotification } = vi.hoisted(() => ({
  refresh: vi.fn(),
  showNotification: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: showNotification } }))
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
  enabled: false,
  crawlIntervalMinutes: 60,
  crawlEnqueuedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

beforeEach(() => {
  vi.mocked(createWatchTarget).mockReset()
  vi.mocked(updateWatchTarget).mockReset()
  vi.mocked(createWatchTarget).mockResolvedValue({ data: null, error: null, status: 200 })
  vi.mocked(updateWatchTarget).mockResolvedValue({ data: null, error: null, status: 200 })
})

describe('WatchTargetFormModal', () => {
  it('必須項目が空なら送信しないこと', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<WatchTargetFormModal isOpen mode='create' onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: '登録' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('名前を入力してください')
    expect(createWatchTarget).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('名前と出品者ページの URL は255文字までしか入力できないこと', async () => {
    const user = userEvent.setup()
    render(<WatchTargetFormModal isOpen mode='create' onClose={vi.fn()} />)

    for (const label of ['名前', '出品者ページの URL']) {
      const input = screen.getByRole('textbox', { name: label })
      await user.click(input)
      await user.paste('a'.repeat(256))
      expect(input).toHaveValue('a'.repeat(255))
    }
  })

  it('モデルが区切り文字だけなら、モデルの入力を求めて送信しないこと', async () => {
    const user = userEvent.setup()
    render(<WatchTargetFormModal isOpen mode='create' onClose={vi.fn()} />)

    await user.type(screen.getByRole('textbox', { name: '名前' }), 'MacBook')
    await user.type(screen.getByRole('textbox', { name: '出品者ページの URL' }), target.sellerUrl)
    await user.type(screen.getByRole('textbox', { name: 'モデル' }), ' , ')
    await user.click(screen.getByRole('button', { name: '登録' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('モデルを入力してください')
    expect(createWatchTarget).not.toHaveBeenCalled()
  })

  it('入力した収集設定を登録し、成功通知・モーダル終了・画面更新を行うこと', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<WatchTargetFormModal isOpen mode='create' onClose={onClose} />)

    await user.type(
      screen.getByRole('textbox', { name: '名前' }),
      'MacBook',
    )
    await user.type(
      screen.getByRole('textbox', { name: '出品者ページの URL' }),
      target.sellerUrl,
    )
    await user.type(
      screen.getByRole('textbox', { name: 'モデル' }),
      'Mac Studio, Mac mini',
    )
    expect(screen.getByRole('combobox', { name: '取得間隔' })).toHaveValue('60')
    await user.selectOptions(screen.getByRole('combobox', { name: '取得間隔' }), '2時間')
    await user.click(screen.getByRole('button', { name: '登録' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(createWatchTarget).toHaveBeenCalledExactlyOnceWith({
      name: 'MacBook',
      sellerUrl: target.sellerUrl,
      models: ['Mac Studio', 'Mac mini'],
      enabled: true,
      crawlIntervalMinutes: 120,
    })
    expect(updateWatchTarget).not.toHaveBeenCalled()
    expect(showNotification).toHaveBeenCalledWith({ color: 'green', message: '収集設定を追加しました' })
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('既存値を表示し、変更した内容を対象 ID とともに更新すること', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<WatchTargetFormModal isOpen mode='edit' target={target} onClose={onClose} />)
    const name = screen.getByRole('textbox', { name: '名前' })
    expect(name).toHaveValue('MacBook')
    expect(screen.getByRole('checkbox', { name: '有効' })).not.toBeChecked()

    await user.clear(name)
    await user.type(name, 'MacBook Pro')
    await user.click(screen.getByRole('checkbox', { name: '有効' }))
    await user.click(screen.getByRole('button', { name: '更新' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(updateWatchTarget).toHaveBeenCalledExactlyOnceWith(3, {
      name: 'MacBook Pro',
      sellerUrl: target.sellerUrl,
      models: ['mac studio'],
      enabled: true,
      crawlIntervalMinutes: 60,
    })
    expect(createWatchTarget).not.toHaveBeenCalled()
    expect(showNotification).toHaveBeenCalledWith({ color: 'green', message: '収集設定を更新しました' })
    expect(refresh).toHaveBeenCalledOnce()
  })

  describe.each([
    { mode: 'create', save: createWatchTarget, submit: '登録', failed: '収集設定の追加に失敗しました' },
    { mode: 'edit', save: updateWatchTarget, submit: '更新', failed: '収集設定の更新に失敗しました' },
  ] as const)('$submit の失敗', ({ mode, save, submit, failed }) => {
    it.each([
      {
        name: '400 なら、BFF が返した理由の文',
        response: { status: 400, message: '名前は1〜255文字で入力してください' },
        expected: '名前は1〜255文字で入力してください',
      },
      {
        name: '503 なら、応答の文でなく、失敗したこと',
        response: { status: 503, message: 'Internal Server Error.' },
        expected: failed,
      },
    ])('$name をモーダル内に示し、入力を保持すること', async ({ response, expected }) => {
      const user = userEvent.setup()
      const onClose = vi.fn()
      vi.mocked(save).mockResolvedValue({
        data: null,
        status: response.status,
        error: { code: response.status, message: response.message, details: [] },
      })
      render(<WatchTargetFormModal isOpen mode={mode} target={target} onClose={onClose} />)

      await user.click(screen.getByRole('button', { name: submit }))

      expect((await screen.findByRole('alert')).textContent).toBe(expected)
      expect(showNotification).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
      expect(screen.getByDisplayValue('MacBook')).toBeInTheDocument()
      expect(refresh).toHaveBeenCalledOnce()
    })

    it('API に接続できなければ、通信に失敗したことを示すこと', async () => {
      const user = userEvent.setup()
      vi.mocked(save).mockRejectedValue(new Error('offline'))
      render(<WatchTargetFormModal isOpen mode={mode} target={target} onClose={vi.fn()} />)

      await user.click(screen.getByRole('button', { name: submit }))

      expect(await screen.findByRole('alert')).toHaveTextContent('通信に失敗しました。時間をおいて再試行してください。')
    })
  })

  it('閉じる操作では保存せずにモーダルを閉じること', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<WatchTargetFormModal isOpen mode='create' onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: '閉じる' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(createWatchTarget).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('閉じて開き直すと、保存しなかった入力を捨てて対象の値から始めること', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<WatchTargetFormModal isOpen mode='edit' target={target} onClose={vi.fn()} />)
    await user.clear(screen.getByRole('textbox', { name: '名前' }))
    await user.type(screen.getByRole('textbox', { name: '名前' }), 'MacBook Pro')

    rerender(<WatchTargetFormModal isOpen={false} mode='edit' target={target} onClose={vi.fn()} />)
    rerender(<WatchTargetFormModal isOpen mode='edit' target={target} onClose={vi.fn()} />)

    expect(screen.getByRole('textbox', { name: '名前' })).toHaveValue('MacBook')
  })

  it('Esc キーで保存せずにモーダルを閉じること', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<WatchTargetFormModal isOpen mode='create' onClose={onClose} />)

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
    expect(createWatchTarget).not.toHaveBeenCalled()
  })
})
