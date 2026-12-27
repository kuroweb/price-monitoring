import type { ReactNode } from 'react'

import { MantineProvider } from '@mantine/core'
import { render as testingLibraryRender } from '@testing-library/react'

import { theme } from '@/lib/theme'

export const render = (ui: ReactNode) =>
  testingLibraryRender(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MantineProvider theme={theme} env='test'>
        {children}
      </MantineProvider>
    ),
  })
