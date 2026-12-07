import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('state pratinjau dev', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))

  it('state=empty mengembalikan daftar kosong tanpa memanggil server', async () => {
    window.history.replaceState({}, '', '/?state=empty')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.poi()).resolves.toEqual({ data: [], meta: {} })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('state=network melempar TypeError', async () => {
    window.history.replaceState({}, '', '/?state=network')
    await expect(api.kategori()).rejects.toBeInstanceOf(TypeError)
  })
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

  it('mengubah timeout request menjadi error jaringan', async () => {
    const controller = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
    vi.stubGlobal('fetch', vi.fn((_: string, init?: RequestInit) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(Object.assign(new Error('timeout'), { name: 'AbortError' })),
        )
      }),
    ))

    const pending = api.poi()
    expect(vi.mocked(fetch).mock.calls[0][1]?.signal).toBe(controller.signal)
    controller.abort()
    await expect(pending).rejects.toBeInstanceOf(TypeError)
  })

  it('memetakan TimeoutError dari AbortSignal.timeout menjadi error jaringan', async () => {
    const nativeTimeout = AbortSignal.timeout.bind(AbortSignal)
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => nativeTimeout(1))
    vi.stubGlobal('fetch', vi.fn((_: string, init?: RequestInit) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
      }),
    ))

    await expect(api.poi()).rejects.toBeInstanceOf(TypeError)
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
