import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useKategori, usePOI } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { PoiCard } from '../components/PoiCard'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { distanceMeters, nearestPOIs } from '../utils/distance'

export function SpotPage() {
  const { t } = useI18n()
  const geo = useGeolocation()
  const hasGeo = geo.lat !== undefined && geo.lng !== undefined
  const [query, setQuery] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const param = Number(searchParams.get('kategori'))
  const kategoriId = Number.isInteger(param) && param > 0 ? param : undefined
  const poiQuery = usePOI(kategoriId)
  const kategoriQuery = useKategori()
  const { data: poiData } = poiQuery
  const { data: kategoriData } = kategoriQuery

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
    <div className="flex min-h-dvh flex-col bg-surface-raised">
      <div className="mx-auto w-full max-w-[800px] flex-1 pb-[15px]">
        <header className="flex h-[124px] flex-col gap-[15px] rounded-b-[32px] bg-accent p-[15px]">
          <div className="flex h-[50px] items-center gap-[10px] rounded-[16px] border border-line bg-surface px-[16px]">
            <Search size={20} aria-hidden="true" className="shrink-0 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={t('spot.search')}
              placeholder={t('spot.search')}
              className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label={t('spot.clear')}
                onClick={() => setQuery('')}
                className="flex h-5 w-5 shrink-0 items-center justify-center text-muted"
              >
                <X size={20} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-[10px] overflow-x-auto">
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className={`shrink-0 whitespace-nowrap rounded-pill px-[10px] py-[5px] font-heading text-sm font-medium text-ink ${
                !kategoriId ? 'border border-line bg-accent-soft' : ''
              }`}
            >
              {t('spot.all')}
            </button>
            {(kategoriData?.data || []).map((kategori) => (
              <button
                key={kategori.id}
                type="button"
                onClick={() => setSearchParams({ kategori: String(kategori.id) })}
                className={`shrink-0 whitespace-nowrap px-[10px] py-[5px] font-heading text-sm font-medium text-ink ${
                  kategoriId === kategori.id ? 'rounded-pill border border-line bg-accent-soft' : ''
                }`}
              >
                {kategori.nama}
              </button>
            ))}
          </div>
        </header>
        <div className="flex flex-col gap-[12px] px-[15px] py-[15px]">
          {pois.map((poi) => (
            <PoiCard
              key={poi.identifier}
              poi={poi}
              distance={
                hasGeo
                  ? distanceMeters(geo.lat!, geo.lng!, poi.latitude, poi.longitude)
                  : undefined
              }
            />
          ))}
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
