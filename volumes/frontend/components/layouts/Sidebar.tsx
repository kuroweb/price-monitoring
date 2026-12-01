'use client'

import type { Dispatch, ReactNode, SetStateAction } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Props = {
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
}

type MenuItem = {
  label: string
  href: string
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

const menuGroups: { title: string; items: MenuItem[] }[] = [
  {
    title: '商品モニタリング',
    items: [
      { label: 'モニタリング設定', href: '/product-monitoring/monitors', icon: settingsIcon },
      { label: '収集設定', href: '/product-monitoring/crawl-settings', icon: listIcon },
      { label: '収集結果を検索', href: '/product-monitoring/crawl-results/search', icon: listIcon },
      { label: '除外する出品者', href: '/product-monitoring/excluded-sellers', icon: settingsIcon },
      { label: '除外した出品', href: '/product-monitoring/excluded-listings', icon: settingsIcon },
    ],
  },
  {
    title: 'Backmarket モニタリング',
    items: [
      { label: '収集結果', href: '/backmarket-monitoring', icon: listIcon },
      { label: '収集設定', href: '/backmarket-monitoring/watch-targets', icon: settingsIcon },
    ],
  },
]

const matchesPath = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`)

// 親のパスを href に持つ項目も前方一致するため、最も具体的な 1 つだけを選択状態にする
const findActiveHref = (pathname: string) =>
  menuGroups
    .flatMap((group) => group.items.map((item) => item.href))
    .filter((href) => matchesPath(pathname, href))
    .reduce<string | undefined>(
      (longest, href) => (longest === undefined || href.length > longest.length ? href : longest),
      undefined,
    )

const Sidebar = ({ open, setOpen }: Props) => {
  const pathname = usePathname()
  const activeHref = findActiveHref(pathname)

  return (
    <>
      <aside
        className={`${
          open ? 'flex' : 'hidden'
        } transition-width fixed left-0 top-0 z-20 h-full w-64 shrink-0 flex-col pt-16 duration-75 md:flex`}
      >
        <div className='flex h-full min-h-0 flex-1 flex-col bg-base-300'>
          <nav className='flex flex-1 flex-col overflow-y-auto pb-4 pt-5'>
            {menuGroups.map((group) => (
              <div key={group.title} className='pb-4'>
                <p className='px-4 pb-2 text-sm font-normal text-gray-500'>{group.title}</p>
                <ul className='space-y-1'>
                  {group.items.map((item) => {
                    const active = item.href === activeHref

                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={`flex items-center rounded-lg px-4 py-2 text-base font-normal hover:bg-base-200 ${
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
              </div>
            ))}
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
