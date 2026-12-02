/* oxlint-disable react/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

type GeoState = {
  lat?: number
  lng?: number
  accuracy?: number
  heading?: number | null
  speed?: number | null
  error?: string
}

type GeoContextValue = GeoState & { retry: () => void }

const GeoContext = createContext<GeoContextValue | undefined>(undefined)

export function GeoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GeoState>(() =>
    navigator.geolocation ? {} : { error: 'unsupported' },
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!navigator.geolocation) return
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
  }, [attempt])

  const retry = useCallback(() => {
    setState({})
    setAttempt((value) => value + 1)
  }, [])

  return (
    <GeoContext.Provider value={{ ...state, retry }}>
      {children}
    </GeoContext.Provider>
  )
}

export function useGeolocation() {
  const context = useContext(GeoContext)
  if (!context) throw new Error('useGeolocation must be used within GeoProvider')
  return context
}
