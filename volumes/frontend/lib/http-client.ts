import camelcaseKeys from 'camelcase-keys'
import snakecaseKeys from 'snakecase-keys'

function getApiBaseUrl(): string {
  return typeof window === 'undefined' ? process.env.NEXT_PRIVATE_API_URL! : window.location.origin
}

export interface ApiResponse<T> {
  data: T | null
  error: ErrorData | null
  status: number
}

export interface ErrorData {
  code: number
  message: string
  details: object[] // 暫定的な型
}

export interface HttpRequestConfig {
  method?: string
  headers?: Record<string, string>
  params?: unknown
  data?: unknown
}

export async function http<T>(
  path: string,
  config: HttpRequestConfig = {},
): Promise<ApiResponse<T>> {
  const data = normalizeRequestData(config.data)
  const response = await fetch(buildUrl(path, normalizeRequestData(config.params)), {
    method: config.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...config.headers,
    },
    body: data ? JSON.stringify(data) : undefined,
  })

  return processResponse<T>(response.status, parseRawBody(await response.text()))
}

function buildUrl(path: string, params?: unknown): string {
  const url = new URL(path, getApiBaseUrl())

  if (!params || typeof params !== 'object') return url.toString()

  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value === undefined || value === null) continue
    searchParams.set(key, String(value))
  }

  url.search = searchParams.toString()
  return url.toString()
}

function parseRawBody(body: string) {
  if (body.length === 0) return null

  try {
    return JSON.parse(body)
  } catch {
    return body
  }
}

function processResponse<T>(status: number, data: unknown): ApiResponse<T> {
  if (status === 204) return { data: null, error: null, status }
  if (status >= 200 && status < 300) {
    return { data: normalizeResponseData(data) as T, error: null, status }
  }
  // nginx / Ingress が BFF に届かないと、JSON でない 502〜504 を返す。接続できないときと同じ扱いにする
  if (status >= 502 && status <= 504 && !isErrorData(data)) {
    throw new Error('API に接続できませんでした')
  }

  return handleErrorResponse<T>(status, data)
}

function handleErrorResponse<T>(status: number, data: unknown): ApiResponse<T> {
  const body = isErrorData(data) && 'error' in data ? data.error : data
  const errorData = isErrorData(body)
    ? (normalizeResponseData(body) as ErrorData)
    : null

  return {
    data: null,
    error: {
      code: errorData?.code || status,
      message: errorData?.message || 'Request failed.',
      details: errorData?.details || [],
    },
    status,
  }
}

function isErrorData(data: unknown): data is ErrorData {
  return typeof data === 'object' && data !== null
}

function normalizeResponseData(data: unknown) {
  if (isCamelCaseConvertible(data)) {
    return camelcaseKeys(data, { deep: true })
  }

  return data
}

function normalizeRequestData(data: unknown) {
  if (isCamelCaseConvertible(data)) {
    return snakecaseKeys(data, { deep: true })
  }

  return data
}

function isCamelCaseConvertible(
  data: unknown,
): data is Record<string, unknown> | readonly Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item))
  }

  return typeof data === 'object' && data !== null
}
