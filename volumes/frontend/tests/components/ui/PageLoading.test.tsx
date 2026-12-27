import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import PageLoading from '@/components/ui/PageLoading'
import { render } from '@/tests/render'

describe('PageLoading', () => {
  it('読み込み中であることを status として伝えること', () => {
    render(<PageLoading />)

    expect(screen.getByRole('status')).toHaveTextContent('読み込み中')
  })
})
