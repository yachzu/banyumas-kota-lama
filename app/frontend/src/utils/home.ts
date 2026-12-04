import type { POI } from '../api/types'
import { distanceMeters, WALKING_MPS } from './distance'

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

// Home's recommendation list: skip the three nearest sites, then take five
// unvisited; once everything is visited, show sites 4–8 from the origin.
export function recommendedFromOrdered(ordered: POI[], visited: string[]): POI[] {
  const nearbyIds = new Set(ordered.slice(0, 3).map((poi) => poi.identifier))
  const unvisited = ordered.filter(
    (poi) => !nearbyIds.has(poi.identifier) && !visited.includes(poi.identifier),
  )
  return unvisited.length ? unvisited.slice(0, 5) : ordered.slice(3, 8)
}

export function routeEstimate(
  pois: POI[],
  origin?: { lat: number; lng: number },
) {
  let distanceM = 0
  const stopDistancesM: number[] = []
  for (let i = 0; i < pois.length; i++) {
    if (i === 0) {
      if (origin) {
        distanceM += distanceMeters(origin.lat, origin.lng, pois[i].latitude, pois[i].longitude)
      }
    } else {
      const from = pois[i - 1]
      const to = pois[i]
      distanceM += distanceMeters(from.latitude, from.longitude, to.latitude, to.longitude)
    }
    stopDistancesM.push(distanceM)
  }
  return {
    identifiers: pois.map((poi) => poi.identifier),
    distanceM,
    durationS: distanceM / WALKING_MPS,
    stopDistancesM,
  }
}
