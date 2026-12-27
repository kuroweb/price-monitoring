'use client'

import { Badge, createTheme } from '@mantine/core'

export const theme = createTheme({
  components: {
    Badge: Badge.extend({
      styles: { root: { textTransform: 'none' } },
    }),
  },
})
