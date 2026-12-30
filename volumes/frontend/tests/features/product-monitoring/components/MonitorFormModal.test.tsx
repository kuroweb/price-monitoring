import { useState } from 'react'

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { createMonitor, updateMonitor } from '@/features/product-monitoring/api/monitors'
import type { Monitor } from '@/features/product-monitoring/api/types'
import MonitorFormModal from '@/features/product-monitoring/components/MonitorFormModal'
import { render } from '@/tests/render'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/monitors', () => ({
  createMonitor: vi.fn(),
  updateMonitor: vi.fn(),
}))

const monitor: Monitor = {
  id: 1,
  name: 'iPhone',
  enabled: false,
  newestNotificationEnabled: false,
  requiredKeywords: [],
  negativeKeywords: [],
  minPrice: 200000,
  maxPrice: 2200000,
  createdAt: '2026-11-20T09:00:00.000+09:00',
  updatedAt: '2026-11-20T09:00:00.000+09:00',
}

function Opener({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type='button' onClick={() => setOpen(true)}>開く</button>
      <MonitorFormModal
        opened={open}
        onClose={() => {
          onClose?.()
          setOpen(false)
        }}
      />
    </>
  )
}

describe('MonitorFormModal', () => {
  it('見出しを名前に持つ dialog として開くこと', async () => {
    render(<Opener />)
    await userEvent.click(screen.getByRole('button', { name: '開く' }))

    expect(screen.getByRole('dialog', { name: 'モニターを追加' })).toBeInTheDocument()
  })

  it('Esc で閉じ、開く前のボタンへフォーカスを戻すこと', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<Opener onClose={onClose} />)
    const opener = screen.getByRole('button', { name: '開く' })
    await user.click(opener)

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('閉じるボタンでも閉じること', async () => {
    const onClose = vi.fn()
    render(<Opener onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: '開く' }))

    await userEvent.click(screen.getByRole('button', { name: '閉じる' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('価格を桁区切りで表示し、数値で登録すること', async () => {
    vi.mocked(createMonitor).mockResolvedValue({ data: monitor, error: null, status: 200 })
    const user = userEvent.setup()
    render(<MonitorFormModal opened onClose={vi.fn()} />)

    await user.type(screen.getByRole('textbox', { name: '名前' }), 'iPhone')
    await user.type(screen.getByRole('textbox', { name: '最低価格（円）' }), '200000')
    expect(screen.getByRole('textbox', { name: '最低価格（円）' })).toHaveValue('200,000')
    await user.click(screen.getByRole('button', { name: '登録' }))

    expect(createMonitor).toHaveBeenCalledWith(expect.objectContaining({ minPrice: 200000, maxPrice: null }))
  })

  it('保存済みの価格を桁区切りで表示し、空欄にした価格は null で更新すること', async () => {
    vi.mocked(updateMonitor).mockResolvedValue({ data: monitor, error: null, status: 200 })
    const user = userEvent.setup()
    render(<MonitorFormModal opened monitor={monitor} onClose={vi.fn()} />)

    expect(screen.getByRole('textbox', { name: '最低価格（円）' })).toHaveValue('200,000')
    expect(screen.getByRole('textbox', { name: '最高価格（円）' })).toHaveValue('2,200,000')
    await user.clear(screen.getByRole('textbox', { name: '最低価格（円）' }))
    await user.click(screen.getByRole('button', { name: '更新' }))

    expect(updateMonitor).toHaveBeenCalledWith(1, expect.objectContaining({ minPrice: null, maxPrice: 2200000 }))
  })
})
