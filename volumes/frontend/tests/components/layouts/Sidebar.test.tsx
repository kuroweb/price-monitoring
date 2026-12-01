import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Sidebar from '@/components/layouts/Sidebar'

const navigation = vi.hoisted(() => ({ pathname: '' }))

vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

const activeLinks = () =>
  screen.getAllByRole('link').filter((item) => item.hasAttribute('aria-current'))

describe('Sidebar', () => {
  beforeEach(() => {
    navigation.pathname = '/product-monitoring/monitors/1'
  })

  it('詳細画面でもモニタリング設定を強調し、項目を押すと閉じること', async () => {
    const close = vi.fn()
    const user = userEvent.setup()
    render(<Sidebar open setOpen={close} />)
    expect(screen.getByRole('link', { name: '収集設定' })).toHaveAttribute('href', '/product-monitoring/crawl-settings')
    expect(screen.queryByRole('link', { name: '最安値一覧' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'カテゴリ管理' })).not.toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'モニタリング設定' })
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(activeLinks()).toEqual([link])
    await user.click(link)
    expect(close).toHaveBeenCalledWith(false)
  })

  it('監視対象の画面では、親のパスを持つ取得結果でなく監視対象だけを強調すること', () => {
    navigation.pathname = '/backmarket-monitoring/watch-targets'
    render(<Sidebar open setOpen={vi.fn()} />)
    expect(activeLinks()).toEqual([screen.getByRole('link', { name: '監視対象' })])
  })

  it('取得結果の画面では取得結果だけを強調すること', () => {
    navigation.pathname = '/backmarket-monitoring'
    render(<Sidebar open setOpen={vi.fn()} />)
    expect(activeLinks()).toEqual([screen.getByRole('link', { name: '取得結果' })])
  })
})
