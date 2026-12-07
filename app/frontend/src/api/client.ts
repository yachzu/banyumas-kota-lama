import type { Envelope, Kategori, LikeResult, Narasi, POI, Rute, WalkMatrix } from './types'
import { getVisitorId } from '../utils/visitor'

const BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (import.meta.env.DEV) {
    const state = new URLSearchParams(window.location.search).get('state')
    if (state === 'network') throw new TypeError('simulated network error')
    if (state === 'server') {
      const error = new Error('HTTP 500') as Error & { status?: number }
      error.status = 500
      throw error
    }
    if (state === 'generic') throw new Error('invalid payload')
    if (state === 'loading') await new Promise((resolve) => setTimeout(resolve, 2000))
    if (state === 'slow') await new Promise((resolve) => setTimeout(resolve, 8000))
    // Empty lists drive the empty states without touching the backend.
    if (
      state === 'empty' &&
      (path === '/poi' || path.startsWith('/poi?') || path === '/kategori')
    ) {
      return { data: [], meta: {} } as T
    }
  }
  const headers = new Headers(init?.headers)
  headers.set('X-Visitor-Id', getVisitorId())
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(10_000),
    })
  } catch (error) {
    const name = (error as { name?: string } | null)?.name
    if (name === 'AbortError' || name === 'TimeoutError') {
      throw new TypeError('request timeout', { cause: error })
    }
    throw error
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(body.message || `HTTP ${response.status}`) as Error & {
      status?: number
    }
    error.status = response.status
    throw error
  }
  return response.json()
}

export const api = {
  poi: (kategoriId?: number) =>
    request<Envelope<POI[]>>(`/poi${kategoriId ? `?kategori_id=${kategoriId}` : ''}`),

  poiDetail: (identifier: string) =>
    request<Envelope<POI>>(`/poi/${encodeURIComponent(identifier)}`),

  narasi: (identifier: string, bahasa: string) =>
    request<Narasi>(`/poi/${encodeURIComponent(identifier)}/narasi?lang=${bahasa}`),

  kategori: () => request<Envelope<Kategori[]>>('/kategori'),

  rute: (identifiers: string[], origin?: { lat: number; lng: number }) =>
    request<Envelope<Rute>>(
      `/rute?poi=${identifiers.map(encodeURIComponent).join(',')}${
        origin ? `&origin=${origin.lat},${origin.lng}` : ''
      }`,
    ),

  walkMatrix: (origin: { lat: number; lng: number }) =>
    request<Envelope<WalkMatrix>>(`/rute/matrix?origin=${origin.lat},${origin.lng}`),

  like: (identifier: string, liked: boolean) =>
    request<Envelope<LikeResult>>(`/poi/${encodeURIComponent(identifier)}/like`, {
      method: liked ? 'PUT' : 'DELETE',
    }),
}
