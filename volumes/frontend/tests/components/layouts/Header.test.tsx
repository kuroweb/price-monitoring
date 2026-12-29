import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import Header from '@/components/layouts/Header'
import { render } from '@/tests/render'

vi.mock('@/features/auth/components/AccountStatus', () => ({ default: () => <span>ログイン状態</span> }))

const props = { mobileOpened: false, onToggleMobile: vi.fn(), desktopOpened: true, onToggleDesktop: vi.fn() }

describe('Header', () => {
  it('ログイン状態を表示すること', () => {
    render(<Header {...props} />)

    expect(screen.getByText('ログイン状態')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Price Monitoring' })).toHaveAttribute('href', '/product-monitoring/monitors')
  })
})
