import { useMemo, useState } from 'react'
import { useKategori, usePOI } from '../api/hooks'
import { BottomNav } from '../components/BottomNav'
import { PoiCard } from '../components/PoiCard'
import { useI18n } from '../i18n'

export function SpotPage() {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [kategoriId, setKategoriId] = useState<number | undefined>()
  const { data: poiData } = usePOI(kategoriId)
  const { data: kategoriData } = useKategori()

  const pois = useMemo(() => {
    const list = poiData?.data || []
    if (!query.trim()) return list
    const needle = query.trim().toLowerCase()
    return list.filter((poi) => poi.nama.toLowerCase().includes(needle))
  }, [poiData, query])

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
