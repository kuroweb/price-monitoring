'use client'

import { Tabs as MantineTabs, type TabsVariant } from '@mantine/core'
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
  variant?: TabsVariant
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

const Tabs = ({ label, items, variant }: Props) => {
  const activeHref = findActiveHref(items, usePathname()) ?? null

  return (
    // 各タブは Link なので、矢印キーで隣のタブを選ぶと画面まで移ってしまう。矢印キーではフォーカスだけを移す
    <MantineTabs value={activeHref} variant={variant} mb='md' activateTabWithKeyboard={false}>
      <MantineTabs.List aria-label={label}>
        {items.map((item) => (
          <MantineTabs.Tab
            key={item.href}
            value={item.href}
            // 既定の余白では、スマホの幅で商品モニタリングの4つのタブが1行に収まらない
            px={{ base: 'xs', sm: 'md' }}
            renderRoot={(props) => <Link href={item.href} {...props} />}
          >
            {item.label}
          </MantineTabs.Tab>
        ))}
      </MantineTabs.List>
    </MantineTabs>
  )
}

export default Tabs
