import type { POI } from '../api/types'
import { distanceMeters } from './distance'

const WALKING_MPS = 1.25 // 4,5 km/jam, sama dengan fallback backend

// FigCraft shows three phases of five dots for 15 POIs; real totals vary.
// ponytail: ceil for the first two phases, remainder for the last.
export function progressPhases(total: number): number[] {
  if (total <= 0) return [0, 0, 0]
  const perPhase = Math.ceil(total / 3)
  const second = Math.min(perPhase, Math.max(0, total - perPhase))
  return [perPhase, second, Math.max(0, total - perPhase - second)]
}

export function topPopular(pois: POI[], limit = 5): POI[] {
  return [...pois]
    .sort((a, b) => b.like_count - a.like_count || a.identifier.localeCompare(b.identifier))
    .slice(0, limit)
}

export function routeEstimate(pois: POI[]) {
  let distanceM = 0
  for (let i = 1; i < pois.length; i++) {
    const from = pois[i - 1]
    const to = pois[i]
    distanceM += distanceMeters(from.latitude, from.longitude, to.latitude, to.longitude)
  }
  return {
    identifiers: pois.map((poi) => poi.identifier),
    distanceM,
    durationS: distanceM / WALKING_MPS,
  }
}
