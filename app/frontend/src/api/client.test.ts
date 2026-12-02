import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'

afterEach(() => vi.unstubAllGlobals())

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
})
