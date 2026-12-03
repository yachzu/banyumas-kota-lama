import { distanceMeters } from './distance'

function nearestIndex(coords: [number, number][], target: { lat: number; lng: number }) {
  let best = Infinity
  let index = 0
  coords.forEach(([lat, lng], i) => {
    const distance = distanceMeters(target.lat, target.lng, lat, lng)
    if (distance < best) {
      best = distance
      index = i
    }
  })
  return index
}

export function cumulativeDistances(coords: [number, number][]) {
  const out: number[] = []
  let total = 0
  coords.forEach(([lat, lng], index) => {
    if (index > 0) {
      const [prevLat, prevLng] = coords[index - 1]
      total += distanceMeters(prevLat, prevLng, lat, lng)
    }
    out.push(total)
  })
  return out
}

// Remaining distance from the visitor to each stop, following the route
// polyline. Stops already passed report zero. Without a visitor position the
// whole route from its start counts.
export function remainingDistancesToStops(
  coords: [number, number][],
  stops: { latitude: number; longitude: number }[],
  user?: { lat: number; lng: number },
) {
  if (coords.length < 2) return stops.map(() => 0)
  const cumulative = cumulativeDistances(coords)
  const start = user ? cumulative[nearestIndex(coords, user)] : 0
  return stops.map((stop) => {
    const index = nearestIndex(coords, { lat: stop.latitude, lng: stop.longitude })
    return Math.max(0, cumulative[index] - start)
  })
}

// Remaining distance per stop using the cumulative distances computed by the
// backend from the same route geometry.
export function remainingFromStopDistances(
  stopDistancesM: number[],
  coords: [number, number][],
  user?: { lat: number; lng: number },
) {
  if (!user || coords.length < 2) return stopDistancesM
  const cumulative = cumulativeDistances(coords)
  const start = cumulative[nearestIndex(coords, user)]
  return stopDistancesM.map((distance) => Math.max(0, distance - start))
}
