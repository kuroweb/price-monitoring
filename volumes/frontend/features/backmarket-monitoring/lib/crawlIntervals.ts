// 定期取得は10分ごとに起動するので、取得間隔は10分の倍数にする。バックエンドの選択肢と揃える
export const CRAWL_INTERVALS: [number, string][] = [
  ...[10, 20, 30, 40, 50].map((minutes): [number, string] => [minutes, `${minutes}分`]),
  ...[1, 2, 3, 4, 6, 8, 12].map((hours): [number, string] => [hours * 60, `${hours}時間`]),
  [1440, '1日'],
]

export const DEFAULT_CRAWL_INTERVAL_MINUTES = 10

export function crawlIntervalLabel(minutes: number): string {
  return CRAWL_INTERVALS.find(([value]) => value === minutes)?.[1] ?? `${minutes}分`
}
