import { useLocation } from 'react-router-dom'

// Dev-only media states, driven by ?state= so they are shareable and reviewable
// from the DEV panel. The API interceptor ignores these values.
export function useImageDevState() {
  const { search } = useLocation()
  if (!import.meta.env.DEV) return null
  const value = new URLSearchParams(search).get('state')
  return value === 'image-loading' || value === 'image-error' ? value : null
}
