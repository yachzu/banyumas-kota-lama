import { useGeofence } from '../hooks/useGeofence'

export function GeofenceToast() {
  const toast = useGeofence()
  if (!toast) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto w-full max-w-[402px] px-4">
      <div role="status" className="rounded-card bg-ink px-4 py-3 text-sm text-surface shadow-lg">
        {toast}
      </div>
    </div>
  )
}
