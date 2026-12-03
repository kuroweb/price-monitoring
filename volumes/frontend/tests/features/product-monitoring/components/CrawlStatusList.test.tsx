import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { CrawlStatus } from '@/features/product-monitoring/api/types'
import CrawlStatusList from '@/features/product-monitoring/components/CrawlStatusList'

const succeeded: CrawlStatus = {
  platform: 'iosys',
  lastSucceededAt: '2026-12-03T10:00:00.000+09:00',
  lastFailedAt: '2026-12-03T09:00:00.000+09:00',
  lastError: 'Timeout::Error: execution expired',
  failing: false,
  stalled: false,
}
const stalled: CrawlStatus = {
  platform: 'mercari',
  lastSucceededAt: null,
  lastFailedAt: '2026-12-03T11:50:00.000+09:00',
  lastError: 'RuntimeError: Search page has no extractable listings',
  failing: true,
  stalled: true,
}

const row = (name: string) => screen.getByText(name).closest('li') as HTMLElement

describe('CrawlStatusList', () => {
  it('サイトごとに状態と最終成功日時を出し、失敗中のエラーを出すこと', () => {
    render(<CrawlStatusList crawlStatuses={[succeeded, stalled, { ...stalled, platform: 'janpara', stalled: false }]} />)

    expect(within(row('イオシス')).getByText('成功')).toBeInTheDocument()
    expect(row('イオシス')).toHaveTextContent('最終成功 12/3 10:00')
    expect(row('イオシス')).not.toHaveTextContent('execution expired')
    expect(within(row('メルカリ')).getByText('長く成功していません')).toHaveClass('badge-error')
    expect(row('メルカリ')).toHaveTextContent(
      '最終成功 なし直近のエラー 12/3 11:50 RuntimeError: Search page has no extractable listings',
    )
    expect(within(row('じゃんぱら')).getByText('失敗中')).toHaveClass('badge-warning')
  })

  it('詳細では、成功したあとも前回のエラーを出すこと', () => {
    render(<CrawlStatusList crawlStatuses={[succeeded]} showPastErrors />)
    expect(row('イオシス')).toHaveTextContent('前回のエラー 12/3 09:00 Timeout::Error: execution expired')
  })

  it('まだ取得していなければ、その旨を出すこと', () => {
    render(<CrawlStatusList crawlStatuses={[]} />)
    expect(screen.getByText('まだ取得していません。')).toBeInTheDocument()
  })
})
