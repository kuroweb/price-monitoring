export const MONITOR_VIEWS = [
  { value: 'cards', label: 'カードあり' },
  { value: 'numbers', label: '数字だけ' },
] as const
export type MonitorView = (typeof MONITOR_VIEWS)[number]['value']

export const MONITOR_VIEW_COOKIE = 'monitor-view'

export const parseMonitorView = (value: string | undefined): MonitorView =>
  value === 'numbers' ? 'numbers' : 'cards'
