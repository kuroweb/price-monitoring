import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Tabs from '@/components/ui/Tabs'
import { backmarketMonitoringTabs } from '@/features/backmarket-monitoring/lib/tabs'
import { exclusionTabs, productMonitoringTabs } from '@/features/product-monitoring/lib/tabs'
import { render } from '@/tests/render'

const navigation = vi.hoisted(() => ({ pathname: '' }))

vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

const activeLabels = () =>
  screen
    .getAllByRole('tab')
    .filter((item) => item.getAttribute('aria-selected') === 'true')
    .map((item) => item.textContent)

describe('Tabs', () => {
  it('項目の順にリンクを出すこと', () => {
    navigation.pathname = '/product-monitoring/monitors'
    render(<Tabs label='商品モニタリング' items={productMonitoringTabs} />)
    expect(screen.getByRole('tablist', { name: '商品モニタリング' })).toBeInTheDocument()
    expect(screen.getAllByRole('tab').map((item) => [item.textContent, item.getAttribute('href')])).toEqual([
      ['モニター', '/product-monitoring/monitors'],
      ['収集設定', '/product-monitoring/crawl-settings'],
      ['収集結果を検索', '/product-monitoring/crawl-results/search'],
      ['除外', '/product-monitoring/excluded-sellers'],
    ])
  })

  it.each([
    ['/product-monitoring/monitors', 'モニター'],
    ['/product-monitoring/monitors/1', 'モニター'],
    ['/product-monitoring/crawl-settings', '収集設定'],
    ['/product-monitoring/crawl-settings/1', '収集設定'],
    ['/product-monitoring/crawl-results/search', '収集結果を検索'],
    ['/product-monitoring/excluded-sellers', '除外'],
    ['/product-monitoring/excluded-listings', '除外'],
  ])('商品モニタリングの %s では %s を選択状態にすること', (pathname, label) => {
    navigation.pathname = pathname
    render(<Tabs label='商品モニタリング' items={productMonitoringTabs} />)
    expect(activeLabels()).toEqual([label])
  })

  it.each([
    ['/product-monitoring/excluded-sellers', '除外する出品者'],
    ['/product-monitoring/excluded-listings', '除外した出品'],
  ])('除外の %s では %s を選択状態にすること', (pathname, label) => {
    navigation.pathname = pathname
    render(<Tabs label='除外' items={exclusionTabs} variant='pills' />)
    expect(activeLabels()).toEqual([label])
  })

  it.each([
    ['/backmarket-monitoring', '収集結果'],
    ['/backmarket-monitoring/watch-targets', '収集設定'],
  ])('Backmarket モニタリングの %s では、親のパスのタブでなく %s だけを選択状態にすること', (pathname, label) => {
    navigation.pathname = pathname
    render(<Tabs label='Backmarket モニタリング' items={backmarketMonitoringTabs} />)
    expect(activeLabels()).toEqual([label])
  })

  it('どの項目にも一致しない画面では何も選択状態にしないこと', () => {
    navigation.pathname = '/mypage'
    render(<Tabs label='商品モニタリング' items={productMonitoringTabs} />)
    expect(activeLabels()).toEqual([])
  })

  it('矢印キーではフォーカスだけを隣のタブへ移し、そのタブを押さないこと', async () => {
    navigation.pathname = '/product-monitoring/crawl-settings'
    const user = userEvent.setup()
    render(<Tabs label='商品モニタリング' items={productMonitoringTabs} />)
    const click = vi.spyOn(HTMLElement.prototype, 'click')
    screen.getByRole('tab', { name: '収集設定' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: '収集結果を検索' })).toHaveFocus()
    expect(click).not.toHaveBeenCalled()
    click.mockRestore()
  })
})
