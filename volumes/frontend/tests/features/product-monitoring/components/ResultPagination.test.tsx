import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import ResultPagination from '@/features/product-monitoring/components/ResultPagination'
import { render } from '@/tests/render'

describe('ResultPagination', () => {
  it('今のページを無効表示にせず選択中として出し、押しても移動しないこと', async () => {
    const onChange = vi.fn()
    render(<ResultPagination label='収集結果のページ' page={2} hasMore onChange={onChange} />)
    const current = screen.getByRole('button', { name: '2ページ' })

    expect(current).toHaveAttribute('aria-current', 'page')
    expect(current).toBeEnabled()
    await userEvent.click(current)
    expect(onChange).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: '3ページ' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(3)
  })

  it('読み込み中は今のページも含めて押せないこと', () => {
    render(<ResultPagination label='収集結果のページ' page={2} hasMore disabled onChange={vi.fn()} />)

    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled()
  })
})
