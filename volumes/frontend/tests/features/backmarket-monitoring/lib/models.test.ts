import { describe, expect, it } from 'vitest'

import { formatModels, parseModels } from '@/features/backmarket-monitoring/lib/models'

describe('機種の入力', () => {
  it('カンマ・読点・改行で区切り、空白を除いて重複をまとめること', () => {
    expect(parseModels(' Mac Studio,Mac mini、\nMac Studio\n , ')).toEqual([
      'Mac Studio',
      'Mac mini',
    ])
  })

  it('保存した機種をカンマ区切りで表示すること', () => {
    expect(formatModels(['mac studio', 'mac mini'])).toBe('mac studio, mac mini')
  })
})
