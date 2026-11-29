import { useEffect, useRef, useState } from 'react'
import { loadBoundaries, resolveVisit, type GeoFeature } from '../utils/geofence'
import { markVisited } from '../utils/visits'

const DWELL_MS = 2000
const TOAST_MS = 3500

export function useGeofence() {
  const [toast, setToast] = useState<string | null>(null)
  const candidate = useRef<{ identifier: string; since: number } | null>(null)
  const announced = useRef(new Set<string>())

  useEffect(() => {
    let watchId: number | null = null
    let cancelled = false
    let toastTimer: ReturnType<typeof setTimeout> | undefined

    void loadBoundaries()
      .then((features: GeoFeature[]) => {
        if (cancelled || !navigator.geolocation) return
        watchId = navigator.geolocation.watchPosition(
          (position) => {
            const { latitude, longitude, accuracy } = position.coords
            const match = resolveVisit(features, latitude, longitude, accuracy)
            if (!match) {
              candidate.current = null
              return
            }

            const identifier = match.properties.identifier
            const now = Date.now()
            if (candidate.current?.identifier !== identifier) {
              candidate.current = { identifier, since: now }
              return
            }
            if (now - candidate.current.since < DWELL_MS) return

            candidate.current = null
            if (announced.current.has(identifier)) return
            if (markVisited(identifier)) announced.current.add(identifier)

            setToast(`Anda memasuki ${match.properties.nama || identifier}`)
            clearTimeout(toastTimer)
            toastTimer = setTimeout(() => setToast(null), TOAST_MS)
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
        )
      })
      .catch(() => {})

    return () => {
      cancelled = true
      if (watchId !== null) navigator.geolocation.clearWatch(watchId)
      clearTimeout(toastTimer)
    }
  }, [])

  return toast
}
