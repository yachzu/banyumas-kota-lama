export interface GeoFeature {
  properties: {
    identifier: string
    nama?: string
    kind?: 'building' | 'area'
    area_level?: number
    [key: string]: unknown
  }
  geometry: {
    type: 'Polygon' | 'MultiPolygon'
    coordinates: number[][][] | number[][][][]
  }
}

export interface GeoCollection {
  type: 'FeatureCollection'
  features: GeoFeature[]
}

const BOUNDARIES_URL = '/assets/boundaries/site-boundaries.geojson'
let cached: GeoFeature[] | null = null

export async function loadBoundaries(): Promise<GeoFeature[]> {
  if (cached) return cached
  const response = await fetch(BOUNDARIES_URL)
  if (!response.ok) throw new Error(`Gagal memuat batas wilayah (${response.status})`)
  const collection = (await response.json()) as GeoCollection
  cached = collection.features
  return cached
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

export function pointInFeature(lng: number, lat: number, feature: GeoFeature): boolean {
  const { type, coordinates } = feature.geometry
  if (type === 'Polygon') return pointInRing(lng, lat, (coordinates as number[][][])[0] || [])
  return (coordinates as number[][][][]).some((polygon) => pointInRing(lng, lat, polygon[0] || []))
}

function ringArea(ring: number[][]): number {
  let sum = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1])
  }
  return Math.abs(sum / 2)
}

function featureArea(feature: GeoFeature): number {
  if (feature.geometry.type === 'Polygon') {
    return ringArea((feature.geometry.coordinates as number[][][])[0] || [])
  }
  return (feature.geometry.coordinates as number[][][][]).reduce(
    (total, polygon) => total + ringArea(polygon[0] || []),
    0,
  )
}

// Bangunan > sub-area > area induk; kalau sama, pilih polygon terkecil.
function specificity(feature: GeoFeature): number {
  if (feature.properties.kind === 'building') return 100
  return 10 + (feature.properties.area_level || 0)
}

export function resolveVisit(
  features: GeoFeature[],
  lat: number,
  lng: number,
  accuracy?: number,
): GeoFeature | null {
  if (accuracy !== undefined && accuracy > 12) return null
  const matches = features.filter((feature) => pointInFeature(lng, lat, feature))
  if (!matches.length) return null
  matches.sort((a, b) => specificity(b) - specificity(a) || featureArea(a) - featureArea(b))
  return matches[0]
}
