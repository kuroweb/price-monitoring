import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Sidebar from '@/components/layouts/Sidebar'

const navigation = vi.hoisted(() => ({ pathname: '' }))

vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

const activeLinks = () =>
  screen.getAllByRole('link').filter((item) => item.hasAttribute('aria-current'))

// 商品モニタリングと Backmarket モニタリングに同じ名前の項目があるため、リンク先で選ぶ
const menuLink = (name: string, href: string) =>
  screen.getAllByRole('link', { name }).find((item) => item.getAttribute('href') === href)

describe('Sidebar', () => {
  beforeEach(() => {
    navigation.pathname = '/product-monitoring/monitors/1'
  })

  it('詳細画面でもモニタリング設定を強調し、項目を押すと閉じること', async () => {
    const close = vi.fn()
    const user = userEvent.setup()
    render(<Sidebar open setOpen={close} />)
    expect(menuLink('収集設定', '/product-monitoring/crawl-settings')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '最安値一覧' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'カテゴリ管理' })).not.toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'モニタリング設定' })
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(activeLinks()).toEqual([link])
    await user.click(link)
    expect(close).toHaveBeenCalledWith(false)
  })

  it('収集設定の画面では、親のパスを持つ収集結果でなく収集設定だけを強調すること', () => {
    navigation.pathname = '/backmarket-monitoring/watch-targets'
    render(<Sidebar open setOpen={vi.fn()} />)
    expect(activeLinks()).toEqual([menuLink('収集設定', '/backmarket-monitoring/watch-targets')])
  })

  it('収集結果の画面では収集結果だけを強調すること', () => {
    navigation.pathname = '/backmarket-monitoring'
    render(<Sidebar open setOpen={vi.fn()} />)
    expect(activeLinks()).toEqual([screen.getByRole('link', { name: '収集結果' })])
  })
})
