import { Badge } from '@mantine/core'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { render } from '@/tests/render'

describe('theme', () => {
  it('Badge の文字を大文字にしないこと', () => {
    render(<Badge>dev</Badge>)

    expect(screen.getByText('dev').closest('.mantine-Badge-root')).toHaveStyle({ textTransform: 'none' })
  })

  it.each([
    ['sm', '40em'],
    ['md', '48em'],
    ['lg', '64em'],
    ['xl', '80em'],
  ])('%s の breakpoint で切り替わる幅を %s にすること', (breakpoint, width) => {
    render(<Badge>dev</Badge>)

    const classes = document.querySelector('style[data-mantine-styles="classes"]')?.textContent
    expect(classes).toContain(`@media (min-width: ${width}) {.mantine-hidden-from-${breakpoint} {display: none !important;}}`)
  })
})
