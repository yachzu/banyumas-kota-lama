import type { POI, WalkMatrix } from '../api/types'

export type Itinerary = {
  identifiers: string[]
  distanceM: number
  durationS: number
  stopDistancesM: number[]
}

// Combines the origin→first leg from `pois` with the POI→POI `matrix` so the
// caller gets one itinerary total and cumulative distance per stop.
export function itineraryFromMatrix(
  stops: POI[],
  data: Pick<WalkMatrix, 'pois' | 'matrix'>,
): Itinerary | undefined {
  if (!stops.length) {
    return { identifiers: [], distanceM: 0, durationS: 0, stopDistancesM: [] }
  }

  const originById = new Map(data.pois.map((entry) => [entry.identifier, entry]))
  const first = originById.get(stops[0].identifier)
  if (!first) return undefined

  const identifiers = stops.map((poi) => poi.identifier)
  let distanceM = first.distance_m
  let durationS = first.duration_s
  const stopDistancesM = [distanceM]

  if (stops.length === 1) {
    return { identifiers, distanceM, durationS, stopDistancesM }
  }

  const matrix = data.matrix
  if (!matrix) return undefined
  const index = new Map(matrix.identifiers.map((identifier, i) => [identifier, i]))

  for (let i = 1; i < stops.length; i++) {
    const from = index.get(stops[i - 1].identifier)
    const to = index.get(stops[i].identifier)
    if (from === undefined || to === undefined) return undefined
    const distance = matrix.distance_m[from]?.[to]
    const duration = matrix.duration_s[from]?.[to]
    if (distance === undefined || duration === undefined) return undefined
    distanceM += distance
    durationS += duration
    stopDistancesM.push(distanceM)
  }

  return { identifiers, distanceM, durationS, stopDistancesM }
}
