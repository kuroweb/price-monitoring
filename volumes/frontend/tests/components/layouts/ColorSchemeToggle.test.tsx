import { renderToString } from 'react-dom/server'

import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ColorSchemeToggle from '@/components/layouts/ColorSchemeToggle'

const STORAGE_KEY = 'mantine-color-scheme-value'

const toggle = (iconOnly = false) => (
  <MantineProvider defaultColorScheme='auto' env='test'>
    <ColorSchemeToggle iconOnly={iconOnly} />
  </MantineProvider>
)

const stubOsColorScheme = (colorScheme: 'light' | 'dark') => {
  const matchMedia = window.matchMedia
  vi.stubGlobal('matchMedia', (query: string) => ({ ...matchMedia(query), matches: query.includes(colorScheme) }))
}

describe('ColorSchemeToggle', () => {
  beforeEach(() => localStorage.clear())

  it.each(['light', 'dark'] as const)('保存した値が無ければ「OS の設定に従う」を選んだ状態にし、OS の設定の %s で表示すること', (os) => {
    stubOsColorScheme(os)
    render(toggle())

    expect(screen.getByRole('radio', { name: 'OS の設定に従う' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', os)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it.each([
    ['ライト', 'light', 'dark'],
    ['ダーク', 'dark', 'light'],
  ] as const)('「%s」を選ぶと OS の設定より優先して保存し、「OS の設定に従う」で戻せること', async (label, colorScheme, os) => {
    stubOsColorScheme(os)
    render(toggle())

    await userEvent.click(screen.getByRole('radio', { name: label }))

    expect(screen.getByRole('radio', { name: label })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', colorScheme)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(colorScheme)

    await userEvent.click(screen.getByRole('radio', { name: 'OS の設定に従う' }))

    expect(screen.getByRole('radio', { name: 'OS の設定に従う' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', os)
    expect(localStorage.getItem(STORAGE_KEY)).toBe('auto')
  })

  it('保存した値を、開き直したときにも選んだ状態にすること', () => {
    localStorage.setItem(STORAGE_KEY, 'dark')
    render(toggle())

    expect(screen.getByRole('radio', { name: 'ダーク' })).toBeChecked()
  })

  it('アイコンだけのときも、名前で選べること', async () => {
    render(toggle(true))

    await userEvent.click(screen.getByRole('radio', { name: 'ダーク' }))

    expect(screen.getByRole('radio', { name: 'ダーク' })).toBeChecked()
  })

  it('hydration の前の HTML では、どれも選んだ状態にしないこと', () => {
    localStorage.setItem(STORAGE_KEY, 'dark')

    const html = renderToString(toggle())

    expect(html).toContain('type="radio"')
    expect(html).not.toContain('checked=""')
  })
})
