'use client'

import type { ReactNode } from 'react'

import { AppShell } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'

import Header from './Header'
import Sidebar from './Sidebar'

type Props = {
  children?: ReactNode
}

const Layout = ({ children }: Props) => {
  const [opened, { toggle, close }] = useDisclosure()

  return (
    <AppShell
      padding='md'
      header={{ height: 60 }}
      navbar={{ width: 256, breakpoint: 'sm', collapsed: { mobile: !opened } }}
    >
      <AppShell.Header>
        <Header opened={opened} onToggle={toggle} />
      </AppShell.Header>
      <AppShell.Navbar p='md'>
        <Sidebar onNavigate={close} />
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  )
}

export default Layout
