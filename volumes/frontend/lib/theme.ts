'use client'

import { Badge, createTheme } from '@mantine/core'

export const theme = createTheme({
  breakpoints: {
    xs: '36em',
    sm: '40em',
    md: '48em',
    lg: '64em',
    xl: '80em',
  },
  components: {
    Badge: Badge.extend({
      styles: { root: { textTransform: 'none' } },
    }),
  },
})
