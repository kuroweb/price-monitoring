import type { ReactNode } from 'react'

import { cookies } from 'next/headers'

import { SIDEBAR_COOKIE } from '@/lib/sidebar'

import LayoutShell from './LayoutShell'

type Props = {
  children?: ReactNode
}

const Layout = async ({ children }: Props) => {
  const initialDesktopOpened = (await cookies()).get(SIDEBAR_COOKIE)?.value !== 'closed'

  return <LayoutShell initialDesktopOpened={initialDesktopOpened}>{children}</LayoutShell>
}

export default Layout
