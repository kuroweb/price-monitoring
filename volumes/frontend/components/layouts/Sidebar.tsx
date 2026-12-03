'use client'

import type { Dispatch, ReactNode, SetStateAction } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { matchesPath } from '@/lib/path'

type Props = {
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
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

const homeIcon = (
  <svg className={iconClassName} xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>
    <path fill='currentColor' d='M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3z' />
  </svg>
)

const menuItems: MenuItem[] = [
  {
    label: '今日の値下がり・新着',
    href: '/',
    basePath: '/',
    icon: homeIcon,
  },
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

const Sidebar = ({ open, setOpen }: Props) => {
  const pathname = usePathname()

  return (
    <>
      <aside
        className={`${
          open ? 'flex' : 'hidden'
        } transition-width fixed left-0 top-0 z-20 h-full w-64 shrink-0 flex-col pt-16 duration-75 md:flex`}
      >
        <div className='flex h-full min-h-0 flex-1 flex-col bg-base-300'>
          <nav className='flex flex-1 flex-col overflow-y-auto pb-4 pt-5'>
            <ul className='space-y-1'>
              {menuItems.map((item) => {
                const active = matchesPath(pathname, item.basePath)

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center whitespace-nowrap rounded-lg px-3 py-2 text-base font-normal hover:bg-base-200 ${
                        active ? 'bg-base-200 font-semibold' : ''
                      }`}
                    >
                      {item.icon}
                      <span className='ml-3'>{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
      </aside>
      <button
        type='button'
        aria-label='サイドバーを閉じる'
        onClick={() => setOpen(!open)}
        className={`${open ? '' : 'hidden'} fixed inset-0 z-10 bg-gray-900 opacity-50`}
      />
    </>
  )
}

export default Sidebar
