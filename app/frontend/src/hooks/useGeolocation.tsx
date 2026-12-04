/* oxlint-disable react/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { isOnboarded } from '../utils/onboarding'

type GeoState = {
  lat?: number
  lng?: number
  accuracy?: number
  heading?: number | null
  speed?: number | null
  error?: string
}

type GeoContextValue = GeoState & {
  request: () => void
  requested: boolean
  retry: () => void
}

const GeoContext = createContext<GeoContextValue | undefined>(undefined)

export function GeoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GeoState>(() =>
    navigator.geolocation ? {} : { error: 'unsupported' },
  )
  const [attempt, setAttempt] = useState(0)
  // ponytail: returning visitors keep the old auto-start; first-timers opt in.
  const [requested, setRequested] = useState(isOnboarded)

  useEffect(() => {
    if (!requested || !navigator.geolocation) return
    const watchId = navigator.geolocation.watchPosition(
      (position) =>
        setState({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
        }),
      () => setState({ error: 'denied' }),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
    )
    return () => navigator.geolocation.clearWatch(watchId)
  }, [attempt, requested])

  const request = useCallback(() => {
    setState({})
    setRequested(true)
    setAttempt((value) => value + 1)
  }, [])

  return (
    <GeoContext.Provider value={{ ...state, request, requested, retry: request }}>
      {children}
    </GeoContext.Provider>
  )
}

export function useGeolocation() {
  const context = useContext(GeoContext)
  if (!context) throw new Error('useGeolocation must be used within GeoProvider')
  return context
}
