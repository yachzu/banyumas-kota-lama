import { distanceMeters } from './distance'

const WALKING_MPS = 1.25 // 4.5 km/h, same as the backend fallback

// Distance left on an active route: from the vertex closest to the visitor to
// the last stop. Without a position the whole route counts as remaining.
export function remainingRoute(
  coords: [number, number][],
  user?: { lat: number; lng: number },
) {
  if (coords.length < 2) return { distanceM: 0, durationS: 0 }

  let start = 0
  if (user) {
    let best = Infinity
    coords.forEach(([lat, lng], index) => {
      const distance = distanceMeters(user.lat, user.lng, lat, lng)
      if (distance < best) {
        best = distance
        start = index
      }
    })
  }

  let distanceM = 0
  for (let i = start + 1; i < coords.length; i++) {
    distanceM += distanceMeters(
      coords[i - 1][0],
      coords[i - 1][1],
      coords[i][0],
      coords[i][1],
    )
  }
  return { distanceM, durationS: distanceM / WALKING_MPS }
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

// Travel distance from the route start to each stop, taking the polyline
// vertex closest to that stop.
export function distancesToStops(
  coords: [number, number][],
  stops: { latitude: number; longitude: number }[],
) {
  if (coords.length < 2) return stops.map(() => 0)
  const cumulative = cumulativeDistances(coords)
  return stops.map((stop) => {
    let best = Infinity
    let index = 0
    coords.forEach(([lat, lng], i) => {
      const distance = distanceMeters(stop.latitude, stop.longitude, lat, lng)
      if (distance < best) {
        best = distance
        index = i
      }
    })
    return cumulative[index]
  })
}
