'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { matchesPath } from '@/lib/path'

export type TabItem = {
  label: string
  href: string
  activePaths?: string[]
}

type Props = {
  label: string
  items: TabItem[]
  variant?: 'border' | 'box'
}

const variantClassName = {
  border: 'tabs-border',
  box: 'tabs-box tabs-sm w-fit',
}

// 親のパスを持つタブも前方一致するため、最も長く一致したパスのタブだけを選択状態にする
const findActiveHref = (items: TabItem[], pathname: string) => {
  let activeHref: string | undefined
  let longest = -1
  for (const item of items) {
    for (const path of item.activePaths ?? [item.href]) {
      if (matchesPath(pathname, path) && path.length > longest) {
        activeHref = item.href
        longest = path.length
      }
    }
  }
  return activeHref
}

const Tabs = ({ label, items, variant = 'border' }: Props) => {
  const activeHref = findActiveHref(items, usePathname())

  return (
    <nav aria-label={label} className='mb-4'>
      <div className={`tabs ${variantClassName[variant]}`}>
        {items.map((item) => {
          const active = item.href === activeHref

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`tab px-2 text-sm sm:px-4 sm:text-base ${active ? 'tab-active' : ''}`}
            >
              {item.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export default Tabs
