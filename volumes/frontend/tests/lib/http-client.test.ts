import { beforeEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/lib/http-client'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('location', new URL('https://dev.price-monitoring.com:8443/products'))
  fetchMock.mockReset()
})

describe('http（ブラウザー）', () => {
  it('ページと同じ origin に GET し、未指定・null の検索条件を除いて snake_case にすること', async () => {
    fetchMock.mockResolvedValue(new Response('{}'))

    await http('/api/v1/products', {
      params: {
        categoryId: 3,
        enabled: false,
        minPrice: 0,
        name: 'Mac Book',
        empty: null,
        absent: undefined,
      },
    })

    const [url, config] = fetchMock.mock.calls[0]
    expect(String(url)).toBe(
      'https://dev.price-monitoring.com:8443/api/v1/products?category_id=3&enabled=false&min_price=0&name=Mac+Book',
    )
    expect(config).toEqual({
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: undefined,
    })
  })

  it('ネストした送信データを変換し、指定したメソッドとヘッダーを使うこと', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 201 }))
    const data = {
      categoryId: 1,
      crawlSetting: { minPrice: 0, requiredKeywords: [{ keyword: 'Mac' }] },
    }

    const result = await http('/api/v1/products', {
      method: 'POST',
      headers: { Authorization: 'Bearer test', 'Content-Type': 'application/custom+json' },
      data,
    })

    expect(fetchMock).toHaveBeenCalledWith('https://dev.price-monitoring.com:8443/api/v1/products', {
      method: 'POST',
      headers: { Authorization: 'Bearer test', 'Content-Type': 'application/custom+json' },
      body: JSON.stringify({
        category_id: 1,
        crawl_setting: { min_price: 0, required_keywords: [{ keyword: 'Mac' }] },
      }),
    })
    expect(data.crawlSetting).toEqual({ minPrice: 0, requiredKeywords: [{ keyword: 'Mac' }] })
    expect(result.status).toBe(201)
  })

  it('レスポンス内のオブジェクトと配列を再帰的に camelCase にすること', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ product_id: 1, crawl_settings: [{ min_price: 10 }] })),
    )

    expect(await http('/products')).toEqual({
      data: { productId: 1, crawlSettings: [{ minPrice: 10 }] },
      error: null,
      status: 200,
    })
  })

  it('配列をトップレベルに持つレスポンスも変換すること', async () => {
    fetchMock.mockResolvedValue(new Response('[{"product_id":1}]'))
    expect((await http('/products')).data).toEqual([{ productId: 1 }])
  })

  it.each(['[]', '[1,2]', '"text"', 'false', '0', 'null', 'not json', ''])(
    'オブジェクト以外の本文 %j を扱うことこと',
    async (body) => {
      fetchMock.mockResolvedValue(new Response(body))
      let expected: unknown = body || null
      if (body && body !== 'not json') expected = JSON.parse(body)
      expect(await http('/products')).toEqual({ data: expected, error: null, status: 200 })
    },
  )

  it('204 では data と error を null にすること', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    expect(await http('/products/1', { method: 'DELETE' })).toEqual({
      data: null,
      error: null,
      status: 204,
    })
  })

  it('入力エラーのコード・メッセージ・詳細を保持すること', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 1001,
          message: '入力内容を確認してください',
          details: [{ field_name: 'category_id' }],
        }),
        { status: 422 },
      ),
    )

    expect(await http('/products')).toEqual({
      data: null,
      status: 422,
      error: {
        code: 1001,
        message: '入力内容を確認してください',
        details: [{ fieldName: 'category_id' }],
      },
    })
  })

  it('BFF の error オブジェクト内の入力エラーを表示できること', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      error: { code: 400, message: '個別出品の検索URLを指定してください', details: [] },
    }), { status: 400 }))

    expect(await http('/product_monitoring/crawl_settings')).toEqual({
      data: null,
      status: 400,
      error: { code: 400, message: '個別出品の検索URLを指定してください', details: [] },
    })
  })

  it.each(['<html>Internal Server Error</html>', '', '{}'])(
    'エラー本文 %j に詳細がなくても HTTP ステータスを返すことこと',
    async (body) => {
      fetchMock.mockResolvedValue(new Response(body, { status: 500 }))
      expect(await http('/products')).toEqual({
        data: null,
        status: 500,
        error: { code: 500, message: 'Request failed.', details: [] },
      })
    },
  )

  it.each([502, 503, 504])('nginx / Ingress が BFF に届かず %i の HTML を返したときも例外にすること', async (status) => {
    fetchMock.mockResolvedValue(new Response('<html></html>', { status }))
    await expect(http('/products')).rejects.toThrow('API に接続できませんでした')
  })

  it('BFF が JSON で返した 503 は、error に入れて返すこと', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { code: 503, message: 'Internal Server Error.' } }, { status: 503 }),
    )
    expect(await http('/products')).toEqual({
      data: null,
      status: 503,
      error: { code: 503, message: 'Internal Server Error.', details: [] },
    })
  })

  it('接続できないときは例外にすること', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(http('/products')).rejects.toThrow('Failed to fetch')
  })
})
