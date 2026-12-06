import { useState } from 'react'

import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ScrollableModal } from '@/components/ui/ScrollableModalBox'

function Opener({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type='button' onClick={() => setOpen(true)}>開く</button>
      {open && (
        <ScrollableModal
          title='モニターを追加'
          onClose={() => {
            onClose?.()
            setOpen(false)
          }}
        >
          <input aria-label='名前' />
        </ScrollableModal>
      )}
    </>
  )
}

describe('ScrollableModal', () => {
  it('見出しを名前に持つ dialog として開くこと', async () => {
    render(<Opener />)
    await userEvent.click(screen.getByRole('button', { name: '開く' }))

    expect(screen.getByRole('dialog', { name: 'モニターを追加' })).toHaveAttribute('open')
  })

  it('Esc の cancel で閉じ、開く前のボタンへフォーカスを戻すこと', async () => {
    const onClose = vi.fn()
    render(<Opener onClose={onClose} />)
    const opener = screen.getByRole('button', { name: '開く' })
    await userEvent.click(opener)

    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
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
