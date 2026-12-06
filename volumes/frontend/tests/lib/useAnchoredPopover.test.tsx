import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useAnchoredPopover } from '@/lib/useAnchoredPopover'

function Menu() {
  const { triggerRef, menuRef, menuId, triggerStyle, menuStyle } = useAnchoredPopover('test-menu')

  return (
    <>
      <button ref={triggerRef} type='button' popoverTarget={menuId} style={triggerStyle}>
        開く
      </button>
      <ul ref={menuRef} id={menuId} popover='auto' style={menuStyle}>
        <li>項目</li>
      </ul>
    </>
  )
}

const toggleEvent = (type: 'beforetoggle' | 'toggle', newState: 'open' | 'closed') =>
  Object.assign(new Event(type), { newState })

const placeTrigger = (rect: Partial<DOMRect>) =>
  vi.spyOn(screen.getByRole('button', { name: '開く' }), 'getBoundingClientRect').mockReturnValue(rect as DOMRect)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useAnchoredPopover', () => {
  it('anchor positioning に対応したブラウザでは、位置を CSS の anchor に任せること', () => {
    vi.stubGlobal('CSS', { supports: () => true })
    render(<Menu />)
    const menu = screen.getByText('項目').closest('ul')!

    menu.dispatchEvent(toggleEvent('beforetoggle', 'open'))

    expect(menu.style.top).toBe('')
    expect(screen.getByRole('button', { name: '開く' }).style.getPropertyValue('anchor-name')).toMatch(/^--test-menu-/)
  })

  it('対応していないブラウザでは、開くときにボタンの下へ右端をそろえて置くこと', () => {
    vi.stubGlobal('CSS', { supports: () => false })
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('innerHeight', 844)
    render(<Menu />)
    placeTrigger({ top: 40, bottom: 72, right: 370 })
    const menu = screen.getByText('項目').closest('ul')!

    menu.dispatchEvent(toggleEvent('beforetoggle', 'open'))
    menu.dispatchEvent(toggleEvent('toggle', 'open'))

    expect(menu.style.position).toBe('fixed')
    expect(menu.style.top).toBe('76px')
    expect(menu.style.right).toBe('20px')
  })

  it('対応していないブラウザで下にはみ出すときは、ボタンの上へ置くこと', () => {
    vi.stubGlobal('CSS', { supports: () => false })
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('innerHeight', 844)
    render(<Menu />)
    placeTrigger({ top: 780, bottom: 812, right: 370 })
    const menu = screen.getByText('項目').closest('ul')!
    vi.spyOn(menu, 'offsetHeight', 'get').mockReturnValue(120)

    menu.dispatchEvent(toggleEvent('beforetoggle', 'open'))
    menu.dispatchEvent(toggleEvent('toggle', 'open'))

    expect(menu.style.top).toBe('656px')
  })

  it('閉じるときは位置を変えないこと', () => {
    vi.stubGlobal('CSS', { supports: () => false })
    render(<Menu />)
    placeTrigger({ top: 40, bottom: 72, right: 370 })
    const menu = screen.getByText('項目').closest('ul')!

    menu.dispatchEvent(toggleEvent('beforetoggle', 'closed'))

    expect(menu.style.top).toBe('')
  })
})
