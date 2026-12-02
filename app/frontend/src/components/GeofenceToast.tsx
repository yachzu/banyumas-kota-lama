import { useEffect, useState } from 'react'
import { useGeofence } from '../hooks/useGeofence'
import { useI18n } from '../i18n'
import { NotificationCard } from './NotificationCard'

const EXIT_MS = 160

export function GeofenceToast() {
  const { t } = useI18n()
  const place = useGeofence()
  const [shown, setShown] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (place) {
      setShown(place)
      setLeaving(false)
    } else if (shown) {
      setLeaving(true)
    }
  }, [place, shown])

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => {
      setShown(null)
      setLeaving(false)
    }, EXIT_MS)
    return () => clearTimeout(timer)
  }, [leaving])

  if (!shown) return null
  return <NotificationCard text={t('map.notifEnter', { nama: shown })} leaving={leaving} />
}
