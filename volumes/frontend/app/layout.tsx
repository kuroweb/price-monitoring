import { ColorSchemeScript, MantineProvider, mantineHtmlProps } from '@mantine/core'
import { type Metadata } from 'next'
import { NuqsAdapter } from 'nuqs/adapters/next/app'

import './globals.css'
import { theme } from '@/lib/theme'
import ToastProvider from '@/lib/toast-provider'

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
        <ColorSchemeScript forceColorScheme='dark' />
      </head>
      <body>
        <MantineProvider forceColorScheme='dark' theme={theme}>
          <NuqsAdapter>
            <ToastProvider>{children}</ToastProvider>
          </NuqsAdapter>
        </MantineProvider>
      </body>
    </html>
  )
}
