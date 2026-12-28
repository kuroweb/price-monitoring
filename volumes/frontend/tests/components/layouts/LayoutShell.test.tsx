import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import LayoutShell from '@/components/layouts/LayoutShell'
import { render } from '@/tests/render'

vi.mock('next/navigation', () => ({ usePathname: () => '/product-monitoring/monitors' }))
vi.mock('@/features/auth/components/AccountStatus', () => ({ default: () => null }))

const desktopButton = () => screen.getByRole('button', { name: /^メニューを/ })
// jsdom は PC の幅で描くので、スマホの幅のボタンは隠れている
const mobileButton = () => {
  const button = screen.getAllByLabelText(/^メニューを/).find((item) => item !== desktopButton())
  if (!button) throw new Error('スマホの幅の開閉のボタンが無い')
  return button
}

beforeEach(() => {
  document.cookie = 'sidebar=; max-age=0; path=/'
})

describe('LayoutShell', () => {
  it('最初は、PC の幅では開き、スマホの幅では閉じていること', () => {
    render(<LayoutShell />)

    expect(screen.getByRole('navigation')).toBeInTheDocument()
    expect(desktopButton()).toHaveAccessibleName('メニューを閉じる')
    expect(desktopButton()).toHaveAttribute('aria-expanded', 'true')
    expect(mobileButton()).toHaveAttribute('aria-label', 'メニューを開く')
    expect(mobileButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('PC の幅で閉じるとサイドバーを隠し、次に開いたときも閉じていること', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<LayoutShell />)
    await user.click(screen.getByRole('button', { name: 'メニューを閉じる' }))
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    unmount()

    render(<LayoutShell />)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'メニューを開く' }))
    expect(screen.getByRole('navigation')).toBeInTheDocument()
    expect(document.cookie).toContain('sidebar=opened')
  })

  it('PC の幅のボタンは開閉しても「≡」のままで、スマホの幅のボタンは開くと「✕」になること', async () => {
    const user = userEvent.setup()
    render(<LayoutShell />)
    expect(desktopButton().firstElementChild).not.toHaveAttribute('data-opened')
    expect(mobileButton().firstElementChild).not.toHaveAttribute('data-opened')

    await user.click(desktopButton())
    await user.click(mobileButton())
    expect(desktopButton().firstElementChild).not.toHaveAttribute('data-opened')
    expect(mobileButton().firstElementChild).toHaveAttribute('data-opened', 'true')
  })

  it('スマホの幅の開閉は、PC の幅の開閉と別に持ち、残さないこと', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<LayoutShell />)
    await user.click(mobileButton())
    expect(mobileButton()).toHaveAttribute('aria-expanded', 'true')
    expect(desktopButton()).toHaveAttribute('aria-expanded', 'true')
    await user.click(desktopButton())
    expect(mobileButton()).toHaveAttribute('aria-expanded', 'true')
    expect(desktopButton()).toHaveAttribute('aria-expanded', 'false')
    unmount()

    render(<LayoutShell />)
    expect(mobileButton()).toHaveAttribute('aria-expanded', 'false')
  })
})
