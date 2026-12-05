import { useEffect, useState } from 'react'
import { useGeofence, type GeofenceToastState } from '../hooks/useGeofence'
import { useI18n } from '../i18n'
import { siteName } from '../utils/siteName'
import { NotificationCard } from './NotificationCard'

const EXIT_MS = 160

export function GeofenceToast() {
  const { t } = useI18n()
  const place = useGeofence()
  const [shown, setShown] = useState<GeofenceToastState | null>(place)
  const [leaving, setLeaving] = useState(false)

  // Adjust during render (React's "state follows props" pattern) so the
  // exit animation can start before the toast text is dropped.
  if (place && (place !== shown || leaving)) {
    setShown(place)
    setLeaving(false)
  } else if (!place && shown && !leaving) {
    setLeaving(true)
  }

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => {
      setShown(null)
      setLeaving(false)
    }, EXIT_MS)
    return () => clearTimeout(timer)
  }, [leaving])

  if (!shown) return null
  return (
    <NotificationCard text={t('map.notifEnter', { nama: siteName(shown, t) })} leaving={leaving} />
  )
}
