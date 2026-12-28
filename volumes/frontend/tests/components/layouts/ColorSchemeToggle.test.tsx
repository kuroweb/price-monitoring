import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ColorSchemeToggle from '@/components/layouts/ColorSchemeToggle'

const STORAGE_KEY = 'mantine-color-scheme-value'

const renderToggle = () =>
  render(
    <MantineProvider defaultColorScheme='auto' env='test'>
      <ColorSchemeToggle />
    </MantineProvider>,
  )

const toggle = () => userEvent.click(screen.getByRole('button', { name: 'ダークモードとライトモードを切り替える' }))

const stubOsColorScheme = (colorScheme: 'light' | 'dark') => {
  const matchMedia = window.matchMedia
  vi.stubGlobal('matchMedia', (query: string) => ({ ...matchMedia(query), matches: query.includes(colorScheme) }))
}

describe('ColorSchemeToggle', () => {
  beforeEach(() => localStorage.clear())

  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const)('初回は OS の設定の %s に従い、押すと %s に変えて保存すること', async (os, next) => {
    stubOsColorScheme(os)
    renderToggle()
    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', os)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()

    await toggle()

    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', next)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(next)
  })

  it('保存した値があれば OS の設定より優先し、押すと元に戻せること', async () => {
    stubOsColorScheme('light')
    localStorage.setItem(STORAGE_KEY, 'dark')
    renderToggle()
    expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'dark')

    await toggle()

    expect(localStorage.getItem(STORAGE_KEY)).toBe('light')
  })
})
