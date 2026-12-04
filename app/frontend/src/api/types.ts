export interface Kategori {
  id: number
  nama: string
}

export interface POI {
  id: string
  identifier: string
  nama: string
  kategori: Kategori
  latitude: number
  longitude: number
  galeri_urls: string[]
  metadata: Record<string, unknown>
  like_count: number
  liked_by_me: boolean
}

export interface LikeResult {
  liked: boolean
  like_count: number
}

export interface Narasi {
  poi_identifier: string
  bahasa: string
  teks_narasi: string
  audio_url: string
}

export interface Rute {
  geometry: { type: string; coordinates: number[][] }
  distance_m: number
  duration_s: number
  stop_distances_m?: number[]
  source: string
  fallback: boolean
}

export interface WalkMetric {
  identifier: string
  distance_m: number
  duration_s: number
}

export interface WalkMatrix {
  pois: WalkMetric[]
  matrix?: {
    identifiers: string[]
    distance_m: number[][]
    duration_s: number[][]
  }
  source: string
}

export interface Envelope<T> {
  data: T
  meta: { total: number }
}
