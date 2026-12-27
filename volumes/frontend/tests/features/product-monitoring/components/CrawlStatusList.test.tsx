import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { CrawlStatus } from '@/features/product-monitoring/api/types'
import CrawlStatusList from '@/features/product-monitoring/components/CrawlStatusList'
import { render } from '@/tests/render'

const succeeded: CrawlStatus = {
  platform: 'iosys',
  lastSucceededAt: '2026-12-03T10:00:00.000+09:00',
  lastFailedAt: '2026-12-03T09:00:00.000+09:00',
  failing: false,
  stalled: false,
}
const stalled: CrawlStatus = {
  platform: 'mercari',
  lastSucceededAt: null,
  lastFailedAt: '2026-12-03T11:50:00.000+09:00',
  failing: true,
  stalled: true,
}

const row = (name: string) => screen.getByText(name).closest('li') as HTMLElement
const badgeColor = (element: HTMLElement) =>
  (element.closest('.mantine-Badge-root') as HTMLElement).style.getPropertyValue('--badge-bg')

describe('CrawlStatusList', () => {
  it('サイトごとに状態と最終成功日時を出し、失敗中なら最後の失敗の日時を出すこと', () => {
    render(<CrawlStatusList crawlStatuses={[succeeded, stalled, { ...stalled, platform: 'janpara', stalled: false }]} />)

    expect(within(row('イオシス')).getByText('成功')).toBeInTheDocument()
    expect(row('イオシス')).toHaveTextContent('最終成功 12/3 10:00')
    expect(row('イオシス')).not.toHaveTextContent('失敗')
    expect(badgeColor(within(row('メルカリ')).getByText('長く成功していません'))).toBe('var(--mantine-color-red-filled)')
    expect(row('メルカリ')).toHaveTextContent('最終成功 なし最後の失敗 12/3 11:50')
    expect(badgeColor(within(row('じゃんぱら')).getByText('失敗中'))).toBe('var(--mantine-color-yellow-filled)')
  })

  it('詳細では、成功したあとも前回の失敗の日時を出すこと', () => {
    render(<CrawlStatusList crawlStatuses={[succeeded]} showPastFailures />)
    expect(row('イオシス')).toHaveTextContent('前回の失敗 12/3 09:00')
  })

  it('まだ取得していなければ、その旨を出すこと', () => {
    render(<CrawlStatusList crawlStatuses={[]} />)
    expect(screen.getByText('まだ取得していません。')).toBeInTheDocument()
  })
})
