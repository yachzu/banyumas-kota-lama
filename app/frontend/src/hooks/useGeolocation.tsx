/* oxlint-disable react/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { isOnboarded } from '../utils/onboarding'

type GeoState = {
  lat?: number
  lng?: number
  accuracy?: number
  heading?: number | null
  speed?: number | null
  error?: string
}

export type GeoOutcome = 'granted' | 'denied' | 'timeout' | 'unsupported'

type GeoContextValue = GeoState & {
  request: () => Promise<GeoOutcome>
  requested: boolean
  retry: () => Promise<GeoOutcome>
}

const GeoContext = createContext<GeoContextValue | undefined>(undefined)

// The browser permission prompt has no "dismissed" event; give the visitor
// 15 s to answer, then continue as a no-answer.
const PROMPT_TIMEOUT_MS = 15000

type PendingRequest = {
  resolve: (outcome: GeoOutcome) => void
  timer: ReturnType<typeof setTimeout>
}

export function GeoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GeoState>(() =>
    navigator.geolocation ? {} : { error: 'unsupported' },
  )
  const [attempt, setAttempt] = useState(0)
  // ponytail: returning visitors keep the old auto-start; first-timers opt in.
  const [requested, setRequested] = useState(isOnboarded)
  const pending = useRef<PendingRequest | null>(null)

  const settle = useCallback((outcome: GeoOutcome) => {
    const current = pending.current
    if (!current) return
    pending.current = null
    clearTimeout(current.timer)
    current.resolve(outcome)
  }, [])

  useEffect(() => {
    if (!requested || !navigator.geolocation) return
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        settle('granted')
        setState({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
        })
      },
      () => {
        settle('denied')
        setState({ error: 'denied' })
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
    )
    return () => navigator.geolocation.clearWatch(watchId)
  }, [attempt, requested, settle])

  const request = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ error: 'unsupported' })
      return Promise.resolve<GeoOutcome>('unsupported')
    }
    settle('timeout')
    setState({})
    setRequested(true)
    setAttempt((value) => value + 1)
    return new Promise<GeoOutcome>((resolve) => {
      const timer = setTimeout(() => settle('timeout'), PROMPT_TIMEOUT_MS)
      pending.current = { resolve, timer }
    })
  }, [settle])

  useEffect(() => () => settle('timeout'), [settle])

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
