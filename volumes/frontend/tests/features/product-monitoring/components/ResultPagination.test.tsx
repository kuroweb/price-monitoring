import { useState } from 'react'

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import ResultPagination from '@/features/product-monitoring/components/ResultPagination'
import { render } from '@/tests/render'

function List({ initialPage = 1 }: { initialPage?: number }) {
  const [page, setPage] = useState(initialPage)

  return (
    <>
      <button type='button' onClick={() => setPage(1)}>絞り込む</button>
      <ul aria-label='一覧' style={{ scrollMarginTop: '76px' }} />
      <ResultPagination label='収集結果のページ' page={page} hasMore onChange={setPage} />
    </>
  )
}

const renderList = ({ top, initialPage }: { top: number; initialPage?: number }) => {
  render(<List initialPage={initialPage} />)
  const list = screen.getByRole('list', { name: '一覧' })
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 0, 0))
  return vi.spyOn(list, 'scrollIntoView')
}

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

  it.each(['次へ', '前へ', '3ページ'])('%s を押してページが変わったら、隠れている一覧の先頭まで戻すこと', async (name) => {
    const scrollIntoView = renderList({ top: -1337, initialPage: 2 })
    expect(scrollIntoView).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name }))

    expect(scrollIntoView).toHaveBeenCalledOnce()
  })

  it('一覧の先頭が見えているときは動かさないこと', async () => {
    const scrollIntoView = renderList({ top: 184 })

    await userEvent.click(screen.getByRole('button', { name: '次へ' }))

    expect(screen.getByRole('button', { name: '2ページ' })).toHaveAttribute('aria-current', 'page')
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('ページの操作以外でページが変わったときは動かさないこと', async () => {
    const scrollIntoView = renderList({ top: -1337, initialPage: 2 })

    await userEvent.click(screen.getByRole('button', { name: '絞り込む' }))

    expect(screen.getByRole('button', { name: '1ページ' })).toHaveAttribute('aria-current', 'page')
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  describe('読み込みを挟んでページが変わるとき', () => {
    const list = (page: number, disabled: boolean) => (
      <>
        <ul aria-label='一覧' style={{ scrollMarginTop: '76px' }} />
        <ResultPagination label='収集結果のページ' page={page} hasMore disabled={disabled} onChange={vi.fn()} />
      </>
    )

    const pressFirstPage = async () => {
      const { rerender } = render(list(2, false))
      const element = screen.getByRole('list', { name: '一覧' })
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -1337, 0, 0))
      const scrollIntoView = vi.spyOn(element, 'scrollIntoView')
      await userEvent.click(screen.getByRole('button', { name: '1ページ' }))
      rerender(list(2, true))
      return { rerender, scrollIntoView }
    }

    it('読み込みが終わって表示が入れ替わったら、一覧の先頭まで戻すこと', async () => {
      const { rerender, scrollIntoView } = await pressFirstPage()
      expect(scrollIntoView).not.toHaveBeenCalled()

      rerender(list(1, false))

      expect(scrollIntoView).toHaveBeenCalledOnce()
    })

    it('読み込みに失敗したら、後でページの操作以外で同じページに変わっても動かさないこと', async () => {
      const { rerender, scrollIntoView } = await pressFirstPage()

      rerender(list(2, false))
      rerender(list(1, false))

      expect(scrollIntoView).not.toHaveBeenCalled()
    })
  })
})
