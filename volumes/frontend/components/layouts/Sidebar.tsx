'use client'

import type { ReactNode } from 'react'

import { NavLink } from '@mantine/core'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { matchesPath } from '@/lib/path'

type Props = {
  onNavigate: () => void
}

type MenuItem = {
  label: string
  href: string
  basePath: string
  icon: ReactNode
}

const iconClassName = 'size-6 shrink-0 text-gray-500'

const settingsIcon = (
  <svg
    className={iconClassName}
    fill='currentColor'
    viewBox='0 0 20 20'
    xmlns='http://www.w3.org/2000/svg'
  >
    <path d='M2 10a8 8 0 018-8v8h8a8 8 0 11-16 0z' />
    <path d='M12 2.252A8.014 8.014 0 0117.748 8H12V2.252z' />
  </svg>
)

const listIcon = (
  <svg className={iconClassName} xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>
    <path
      fill='currentColor'
      d='M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3H3zm0 5h18v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zm4 3v2h10v-2zm0 4v2h7v-2z'
    />
  </svg>
)

const menuItems: MenuItem[] = [
  {
    label: '商品モニタリング',
    href: '/product-monitoring/monitors',
    basePath: '/product-monitoring',
    icon: settingsIcon,
  },
  {
    label: 'Backmarket モニタリング',
    href: '/backmarket-monitoring',
    basePath: '/backmarket-monitoring',
    icon: listIcon,
  },
]

const Sidebar = ({ onNavigate }: Props) => {
  const pathname = usePathname()

  return menuItems.map((item) => {
    const active = matchesPath(pathname, item.basePath)

    return (
      <NavLink
        key={item.href}
        component={Link}
        href={item.href}
        onClick={onNavigate}
        active={active}
        aria-current={active ? 'page' : undefined}
        label={item.label}
        leftSection={item.icon}
      />
    )
  })
}

export default Sidebar
