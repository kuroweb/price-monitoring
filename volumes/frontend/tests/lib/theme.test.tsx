import { Badge } from '@mantine/core'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { render } from '@/tests/render'

describe('theme', () => {
  it('Badge の文字を大文字にしないこと', () => {
    render(<Badge>dev</Badge>)

    expect(screen.getByText('dev').closest('.mantine-Badge-root')).toHaveStyle({ textTransform: 'none' })
  })
})
