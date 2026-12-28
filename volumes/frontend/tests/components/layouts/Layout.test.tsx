// @vitest-environment node
import { renderToString } from 'react-dom/server'

import { MantineProvider } from '@mantine/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Layout from '@/components/layouts/Layout'
import { theme } from '@/lib/theme'

const { cookieValue } = vi.hoisted(() => ({ cookieValue: { current: undefined as string | undefined } }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'sidebar' && cookieValue.current ? { name, value: cookieValue.current } : undefined),
  }),
}))
vi.mock('next/navigation', () => ({ usePathname: () => '/product-monitoring/monitors' }))
vi.mock('@/features/auth/components/AccountStatus', () => ({ default: () => null }))

beforeEach(() => {
  cookieValue.current = undefined
})

describe('Layout', () => {
  it.each([
    [undefined, true],
    ['opened', true],
    ['closed', false],
    ['unknown', true],
  ])('保存した状態が %s のとき、サーバーが最初から描く開閉は %s であること', async (saved, opened) => {
    cookieValue.current = saved
    const html = renderToString(<MantineProvider theme={theme}>{await Layout({})}</MantineProvider>)

    expect(html.match(/<nav[^>]*>/)?.[0].includes('mantine-hidden-from-md')).toBe(!opened)
  })
})
