import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useKategori, usePOI } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { PoiCard } from '../components/PoiCard'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { nearestPOIs } from '../utils/distance'

export function SpotPage() {
  const { t } = useI18n()
  const geo = useGeolocation()
  const hasGeo = geo.lat !== undefined && geo.lng !== undefined
  const [query, setQuery] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const param = Number(searchParams.get('kategori'))
  const kategoriId = Number.isInteger(param) && param > 0 ? param : undefined
  const { data: poiData } = usePOI(kategoriId)
  const { data: kategoriData } = useKategori()

  const pois = useMemo(() => {
    let list = poiData?.data || []
    if (query.trim()) {
      const needle = query.trim().toLowerCase()
      list = list.filter((poi) => poi.nama.toLowerCase().includes(needle))
    }
    return hasGeo
      ? nearestPOIs(list, geo.lat!, geo.lng!)
      : [...list].sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
  }, [poiData, query, hasGeo, geo.lat, geo.lng])

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="mx-auto w-full max-w-[800px] flex-1 px-4 pb-6">
        <h1 className="mt-6 font-heading text-2xl font-semibold">{t('spot.title')}</h1>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('spot.search')}
          className="mt-4 w-full rounded-control border border-line bg-surface px-4 py-3 text-sm"
        />

        <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setSearchParams({})}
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
              onClick={() => setSearchParams({ kategori: String(kategori.id) })}
              className={`shrink-0 rounded-pill border px-3 py-1 text-xs ${
                kategoriId === kategori.id ? 'border-accent bg-accent-soft' : 'border-line'
              }`}
            >
              {kategori.nama}
            </button>
          ))}
        </div>

        <p className="mt-3 text-xs text-muted">
          {pois.length} {t('spot.count')}
        </p>
        <div className="mt-2 space-y-2">
          {pois.map((poi) => <PoiCard key={poi.identifier} poi={poi} />)}
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
