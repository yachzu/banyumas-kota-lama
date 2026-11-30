import { useCallback, useEffect, useState } from 'react'

type GeoState = { lat?: number; lng?: number; error?: string }

export function useGeolocation() {
  const [state, setState] = useState<GeoState>(() =>
    navigator.geolocation ? {} : { error: 'unsupported' },
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (position) => setState({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => setState({ error: 'denied' }),
      { enableHighAccuracy: false, timeout: 10000 },
    )
  }, [attempt])

  const retry = useCallback(() => {
    setState({})
    setAttempt((value) => value + 1)
  }, [])
  return { ...state, retry }
}
