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
