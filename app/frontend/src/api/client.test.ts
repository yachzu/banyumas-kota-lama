import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('request errors', () => {
  it('menyimpan status HTTP 5xx pada error yang berasal dari body message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ message: 'gagal mengambil data POI' }),
    }))
    await expect(api.poi()).rejects.toMatchObject({
      message: 'gagal mengambil data POI',
      status: 500,
    })
  })

  it('mengirim X-Visitor-Id pada semua request', async () => {
    localStorage.setItem('visitorId', 'visitor-test-1234')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [], meta: { total: 0 } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await api.kategori()

    const [, init] = fetchMock.mock.calls[0]
    expect(new Headers(init?.headers).get('X-Visitor-Id')).toBe('visitor-test-1234')
  })
})
