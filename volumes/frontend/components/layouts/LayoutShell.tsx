'use client'

import { type ReactNode, useEffect, useState } from 'react'

import { AppShell } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'

import { SIDEBAR_COOKIE } from '@/lib/sidebar'

import ColorSchemeToggle from './ColorSchemeToggle'
import Header from './Header'
import Sidebar from './Sidebar'

type Props = {
  children?: ReactNode
  initialDesktopOpened?: boolean
}

const readSavedDesktopOpened = () => !document.cookie.split('; ').includes(`${SIDEBAR_COOKIE}=closed`)

const LayoutShell = ({ children, initialDesktopOpened = true }: Props) => {
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] = useDisclosure()
  // 「戻る」では Next.js が前に受け取った initialDesktopOpened を使い回すので、ブラウザでは cookie を読み直す
  const [desktopOpened, setDesktopOpened] = useState(() =>
    typeof document === 'undefined' ? initialDesktopOpened : readSavedDesktopOpened(),
  )

  // Safari はスクリプトで書いた cookie を7日で消すので、変えたときだけでなく開くたびに書く
  useEffect(() => {
    document.cookie = `${SIDEBAR_COOKIE}=${desktopOpened ? 'opened' : 'closed'}; path=/; max-age=31536000; samesite=lax`
  }, [desktopOpened])

  return (
    <AppShell
      padding='md'
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'md', collapsed: { mobile: !mobileOpened, desktop: !desktopOpened } }}
    >
      <AppShell.Header>
        <Header
          mobileOpened={mobileOpened}
          onToggleMobile={toggleMobile}
          desktopOpened={desktopOpened}
          onToggleDesktop={() => setDesktopOpened(!desktopOpened)}
        />
      </AppShell.Header>
      <AppShell.Navbar p='md' hiddenFrom={desktopOpened ? undefined : 'md'}>
        <Sidebar onNavigate={closeMobile} />
        <ColorSchemeToggle hiddenFrom='md' mt='md' />
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  )
}

export default LayoutShell
