import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Sidebar from '@/components/layouts/Sidebar'
import { render } from '@/tests/render'

const navigation = vi.hoisted(() => ({ pathname: '' }))

vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

const activeLinks = () =>
  screen.getAllByRole('link').filter((item) => item.hasAttribute('aria-current'))

describe('Sidebar', () => {
  it('機能ごとに1項目だけを出し、機能の入口へリンクすること', () => {
    navigation.pathname = '/product-monitoring/monitors'
    render(<Sidebar onNavigate={vi.fn()} />)
    expect(screen.getAllByRole('link').map((item) => [item.textContent, item.getAttribute('href')])).toEqual([
      ['商品モニタリング', '/product-monitoring/monitors'],
      ['Backmarket モニタリング', '/backmarket-monitoring'],
    ])
  })

  it.each([
    '/product-monitoring/monitors/1',
    '/product-monitoring/crawl-settings/1',
    '/product-monitoring/crawl-results/search',
    '/product-monitoring/excluded-listings',
  ])('%s では商品モニタリングだけを強調すること', (pathname) => {
    navigation.pathname = pathname
    render(<Sidebar onNavigate={vi.fn()} />)
    expect(activeLinks()).toEqual([screen.getByRole('link', { name: '商品モニタリング' })])
  })

  it.each(['/backmarket-monitoring', '/backmarket-monitoring/watch-targets'])(
    '%s では Backmarket モニタリングだけを強調すること',
    (pathname) => {
      navigation.pathname = pathname
      render(<Sidebar onNavigate={vi.fn()} />)
      expect(activeLinks()).toEqual([screen.getByRole('link', { name: 'Backmarket モニタリング' })])
    },
  )

  it('項目を押すと閉じること', async () => {
    navigation.pathname = '/product-monitoring/monitors'
    const close = vi.fn()
    const user = userEvent.setup()
    render(<Sidebar onNavigate={close} />)
    await user.click(screen.getByRole('link', { name: 'Backmarket モニタリング' }))
    expect(close).toHaveBeenCalled()
  })
})
