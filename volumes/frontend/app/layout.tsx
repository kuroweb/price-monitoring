import '@mantine/core/styles.layer.css'
import '@mantine/notifications/styles.layer.css'
import { ColorSchemeScript, MantineProvider, mantineHtmlProps } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import { type Metadata } from 'next'
import { NuqsAdapter } from 'nuqs/adapters/next/app'

import { cssVariablesResolver, theme } from '@/lib/theme'

const composeProjectName = process.env.NEXT_PUBLIC_COMPOSE_PROJECT_NAME

export const metadata: Metadata = {
  title: composeProjectName ? `[${composeProjectName}] Price Monitoring` : 'Price Monitoring',
  description: 'Price Monitoring',
}

export const dynamic = 'force-dynamic'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='ja' {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme='auto' />
      </head>
      <body>
        <MantineProvider defaultColorScheme='auto' theme={theme} cssVariablesResolver={cssVariablesResolver}>
          <Notifications />
          <NuqsAdapter>{children}</NuqsAdapter>
        </MantineProvider>
      </body>
    </html>
  )
}
