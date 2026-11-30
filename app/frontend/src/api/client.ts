import type { Envelope, Kategori, LikeResult, Narasi, POI, Rute } from './types'
import { getVisitorId } from '../utils/visitor'

const BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, init)
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || `HTTP ${response.status}`)
  }
  return response.json()
}

const visitorHeaders = () => ({ 'X-Visitor-Id': getVisitorId() })

export const api = {
  poi: (kategoriId?: number) =>
    request<Envelope<POI[]>>(`/poi${kategoriId ? `?kategori_id=${kategoriId}` : ''}`, {
      headers: visitorHeaders(),
    }),

  poiDetail: (identifier: string) =>
    request<Envelope<POI>>(`/poi/${encodeURIComponent(identifier)}`, {
      headers: visitorHeaders(),
    }),

  narasi: (identifier: string, bahasa: string) =>
    request<Narasi>(`/poi/${encodeURIComponent(identifier)}/narasi?lang=${bahasa}`),

  kategori: () => request<Envelope<Kategori[]>>('/kategori'),

  rute: (identifiers: string[]) =>
    request<Envelope<Rute>>(`/rute?poi=${identifiers.map(encodeURIComponent).join(',')}`),

  like: (identifier: string, liked: boolean) =>
    request<Envelope<LikeResult>>(`/poi/${encodeURIComponent(identifier)}/like`, {
      method: liked ? 'PUT' : 'DELETE',
      headers: visitorHeaders(),
    }),
}
