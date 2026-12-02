import type { TabItem } from '@/components/ui/Tabs'

export const productMonitoringTabs: TabItem[] = [
  { label: 'モニター', href: '/product-monitoring/monitors' },
  { label: '収集設定', href: '/product-monitoring/crawl-settings' },
  { label: '収集結果を検索', href: '/product-monitoring/crawl-results/search' },
  {
    label: '除外',
    href: '/product-monitoring/excluded-sellers',
    activePaths: ['/product-monitoring/excluded-sellers', '/product-monitoring/excluded-listings'],
  },
]

export const exclusionTabs: TabItem[] = [
  { label: '除外する出品者', href: '/product-monitoring/excluded-sellers' },
  { label: '除外した出品', href: '/product-monitoring/excluded-listings' },
]
