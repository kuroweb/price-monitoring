import { describe, expect, it } from 'vitest'

import {
  CRAWL_INTERVALS,
  crawlIntervalLabel,
} from '@/features/backmarket-monitoring/lib/crawlIntervals'

describe('取得間隔の選択肢', () => {
  it('10〜50分の10分刻みと、1〜12時間・1日を選べること', () => {
    expect(CRAWL_INTERVALS.map(([minutes]) => minutes)).toEqual([
      10, 20, 30, 40, 50, 60, 120, 180, 240, 360, 480, 720, 1440,
    ])
  })

  it('分の値を画面の表示に変えること', () => {
    expect(crawlIntervalLabel(30)).toBe('30分')
    expect(crawlIntervalLabel(120)).toBe('2時間')
    expect(crawlIntervalLabel(1440)).toBe('1日')
  })
})
