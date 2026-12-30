import type { ReactNode } from 'react'

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import ErrorPage from '@/app/error'
import { render } from '@/tests/render'

vi.mock('@/components/layouts/LayoutShell', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }))

it('「再試行」で、画面のデータを取り直す retry を呼ぶこと', async () => {
  const retry = vi.fn()
  const reset = vi.fn()
  const props = { error: new Error('error'), retry, reset }
  render(<ErrorPage {...props} />)

  await userEvent.click(screen.getByRole('button', { name: '再試行' }))

  expect(retry).toHaveBeenCalledOnce()
  expect(reset).not.toHaveBeenCalled()
})
