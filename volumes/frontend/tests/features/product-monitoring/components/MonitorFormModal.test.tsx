import { useState } from 'react'

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import MonitorFormModal from '@/features/product-monitoring/components/MonitorFormModal'
import { render } from '@/tests/render'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/features/product-monitoring/api/actions', () => ({
  createMonitor: vi.fn(),
  updateMonitor: vi.fn(),
}))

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
})
