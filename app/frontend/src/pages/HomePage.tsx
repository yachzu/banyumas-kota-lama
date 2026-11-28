import { useState } from 'react'
import { useKategori, usePOI } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { PoiCard } from '../components/PoiCard'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { distanceMeters, nearestPOIs } from '../utils/distance'

function visitedCount() {
  try {
    const value = JSON.parse(localStorage.getItem('visited') || '[]')
    return Array.isArray(value) ? value.length : 0
  } catch {
    return 0
  }
}

export function HomePage() {
  const { t } = useI18n()
  const geo = useGeolocation()
  const { data: poiData } = usePOI()
  const { data: kategoriData } = useKategori()
  const [kategoriId, setKategoriId] = useState<number | undefined>()
  const { data: filtered } = usePOI(kategoriId)

  const pois = (kategoriId ? filtered?.data : poiData?.data) || []
  const total = poiData?.meta.total || 0
  const ordered = geo.lat !== undefined && geo.lng !== undefined
    ? nearestPOIs(pois, geo.lat, geo.lng)
    : pois
  const visited = visitedCount()

  const [greeting] = useState(() => {
    const hour = new Date().getHours()
    return hour < 11 ? 'morning' : hour < 15 ? 'afternoon' : 'evening'
  })

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="flex-1 px-4 pb-6">
        <h1 className="mt-6 font-heading text-2xl font-semibold">{t(`home.${greeting}`)},</h1>

        {geo.error && (
          <div className="mt-4 rounded-card border border-line bg-surface-raised p-4 text-sm">
            <p className="font-semibold">{t('home.locationDenied')}</p>
            <p className="mt-1 text-muted">{t('home.locationHint')}</p>
          </div>
        )}

        <div className="mt-4 rounded-card bg-accent-soft p-4">
          <p className="font-heading text-sm font-semibold">
            {visited} / {total} {t('home.visited')}
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-pill bg-surface">
            <div
              className="h-full bg-accent"
              style={{ width: `${total ? (visited / total) * 100 : 0}%` }}
            />
          </div>
        </div>

        <h2 className="mt-6 font-heading text-sm font-semibold">{t('home.categories')}</h2>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setKategoriId(undefined)}
            className={`shrink-0 rounded-pill border px-3 py-1 text-xs ${
              !kategoriId ? 'border-accent bg-accent-soft' : 'border-line'
            }`}
          >
            {t('spot.all')}
          </button>
          {(kategoriData?.data || []).map((kategori) => (
            <button
              key={kategori.id}
              type="button"
              onClick={() => setKategoriId(kategori.id)}
              className={`shrink-0 rounded-pill border px-3 py-1 text-xs ${
                kategoriId === kategori.id ? 'border-accent bg-accent-soft' : 'border-line'
              }`}
            >
              {kategori.nama}
            </button>
          ))}
        </div>

        <h2 className="mt-5 font-heading text-sm font-semibold">{t('home.nearby')}</h2>
        <div className="mt-2 space-y-2">
          {ordered.slice(0, 3).map((poi) => (
            <PoiCard
              key={poi.identifier}
              poi={poi}
              distance={
                geo.lat !== undefined && geo.lng !== undefined
                  ? distanceMeters(geo.lat, geo.lng, poi.latitude, poi.longitude)
                  : undefined
              }
            />
          ))}
          {!pois.length && <p className="text-sm text-muted">{t('home.empty')}</p>}
        </div>

        {ordered.length > 3 && (
          <>
            <h2 className="mt-5 font-heading text-sm font-semibold">{t('home.recommended')}</h2>
            <div className="mt-2 space-y-2">
              {ordered.slice(3, 6).map((poi) => <PoiCard key={poi.identifier} poi={poi} />)}
            </div>
          </>
        )}
      </div>
      <BottomNav />
    </div>
  )
}
