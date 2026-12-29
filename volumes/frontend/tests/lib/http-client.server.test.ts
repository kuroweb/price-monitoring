// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { http } from '@/lib/http-client'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubEnv('NEXT_PRIVATE_API_URL', 'http://backend.test:3000')
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})

describe('http（サーバー）', () => {
  it('非公開 URL に接続し、渡した Cookie を送ること', async () => {
    fetchMock.mockResolvedValue(new Response('{"product_id":1}'))

    expect(await http('/products', { params: { categoryId: 2 }, headers: { Cookie: 'session=123' } })).toEqual({
      data: { productId: 1 },
      error: null,
      status: 200,
    })
    expect(fetchMock).toHaveBeenCalledWith('http://backend.test:3000/products?category_id=2', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', Cookie: 'session=123' },
      body: undefined,
    })
  })
})
