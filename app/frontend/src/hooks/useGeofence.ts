import { useEffect, useRef, useState } from 'react'
import { loadBoundaries, resolveVisit, type GeoFeature } from '../utils/geofence'
import { markVisited } from '../utils/visits'
import { playChime } from '../utils/chime'
import { useGeolocation } from './useGeolocation'

const DWELL_MS = 2000
const TOAST_MS = 5000

export type GeofenceToastState = { identifier: string; nama: string }

export function useGeofence() {
  const [toast, setToast] = useState<GeofenceToastState | null>(null)
  const [boundaries, setBoundaries] = useState<GeoFeature[] | null>(null)
  const { lat, lng, accuracy } = useGeolocation()
  const candidate = useRef<{ identifier: string; since: number } | null>(null)
  const announced = useRef(new Set<string>())
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const dwellTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    void loadBoundaries()
      .then((features) => {
        if (cancelled) return
        setBoundaries(features)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!boundaries || lat === undefined || lng === undefined || accuracy === undefined) {
      candidate.current = null
      clearTimeout(dwellTimer.current)
      return
    }
    if (accuracy > 12) {
      candidate.current = null
      clearTimeout(dwellTimer.current)
      return
    }

    const match = resolveVisit(boundaries, lat, lng, accuracy)
    if (!match) {
      candidate.current = null
      clearTimeout(dwellTimer.current)
      return
    }

    const identifier = match.properties.identifier
    const announce = () => {
      if (candidate.current?.identifier !== identifier) return
      candidate.current = null
      if (announced.current.has(identifier)) return
      if (markVisited(identifier)) announced.current.add(identifier)

      setToast({ identifier, nama: match.properties.nama || identifier })
      playChime()
      clearTimeout(toastTimer.current)
      toastTimer.current = setTimeout(() => setToast(null), TOAST_MS)
    }

    const now = Date.now()
    if (candidate.current?.identifier !== identifier) {
      candidate.current = { identifier, since: now }
      clearTimeout(dwellTimer.current)
      dwellTimer.current = setTimeout(announce, DWELL_MS)
      return
    }
    if (now - candidate.current.since < DWELL_MS) return

    announce()
  }, [boundaries, lat, lng, accuracy])

  useEffect(() => {
    return () => {
      clearTimeout(toastTimer.current)
      clearTimeout(dwellTimer.current)
    }
  }, [])

  return toast
}
