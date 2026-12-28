export const formatYen = (value: number) => `¥${value.toLocaleString()}`

const percentDiffFormat = new Intl.NumberFormat('ja-JP', { style: 'percent', signDisplay: 'exceptZero' })

export const formatPercentDiff = (value: number, base: number) =>
  percentDiffFormat.format(value / base - 1).replace('-', '−')

export const formatDate = (value: string) => {
  const [, month, day] = value.substring(0, 10).split('-')
  return `${Number(month)}/${Number(day)}`
}

export const platformNames: Record<string, string> = {
  mercari: 'メルカリ',
  yahoo_auction: 'ヤフオク',
  yahoo_fleamarket: 'ヤフーフリマ',
  janpara: 'じゃんぱら',
  iosys: 'イオシス',
  treasure_factory: 'トレファク',
}

export const platformName = (platform: string | null) =>
  platform ? (platformNames[platform] ?? platform) : '未対応'

export const platformColors: Record<string, string> = {
  mercari: 'red',
  yahoo_auction: 'yellow',
  yahoo_fleamarket: 'green',
  janpara: 'blue',
  iosys: 'cyan',
  treasure_factory: 'orange',
}
