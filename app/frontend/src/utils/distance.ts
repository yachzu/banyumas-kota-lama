import type { POI } from '../api/types'

// Walking speed used whenever ORS data is unavailable, matching the backend fallback.
export const WALKING_MPS = 1.25

export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLng = rad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// ponytail: 3 decimals ~100 m; keeps GPS jitter on the same query/cache key.
export function snapOrigin<T extends { lat: number; lng: number }>(origin: T): T {
  const round = (value: number) => Math.round(value * 1000) / 1000
  return { ...origin, lat: round(origin.lat), lng: round(origin.lng) }
}

export function nearestPOIs(pois: POI[], lat: number, lng: number) {
  return [...pois].sort(
    (a, b) =>
      distanceMeters(lat, lng, a.latitude, a.longitude) -
      distanceMeters(lat, lng, b.latitude, b.longitude),
  )
}

export function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(2)} km`
}

export function walkMinutes(seconds: number) {
  return Math.max(1, Math.round(seconds / 60))
}
