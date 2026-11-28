import type { Envelope, Kategori, Narasi, POI, Rute } from './types'

const BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}${path}`)
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || `HTTP ${response.status}`)
  }
  return response.json()
}

export const api = {
  poi: (kategoriId?: number) =>
    get<Envelope<POI[]>>(`/poi${kategoriId ? `?kategori_id=${kategoriId}` : ''}`),

  poiDetail: (identifier: string) =>
    get<Envelope<POI>>(`/poi/${encodeURIComponent(identifier)}`),

  narasi: (identifier: string, bahasa: string) =>
    get<Narasi>(`/poi/${encodeURIComponent(identifier)}/narasi?lang=${bahasa}`),

  kategori: () => get<Envelope<Kategori[]>>('/kategori'),

  rute: (identifiers: string[]) =>
    get<Envelope<Rute>>(`/rute?poi=${identifiers.map(encodeURIComponent).join(',')}`),
}
