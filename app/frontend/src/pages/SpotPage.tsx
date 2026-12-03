import { useEffect, useMemo, useRef, useState } from 'react'
import { OctagonAlert, Search, ServerCrash, WifiOff, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useKategori, usePOI, useWalkMatrix } from '../api/hooks'
import type { POI } from '../api/types'
import { BottomNav } from '../components/BottomNav'
import { PoiCard } from '../components/PoiCard'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { distanceMeters, nearestPOIs, WALKING_MPS } from '../utils/distance'

function SpotSkeleton() {
  return (
    <div
      data-testid="spot-skeleton"
      aria-hidden="true"
      className="flex flex-col gap-[12px] px-[15px] py-[15px]"
    >
      {[0, 1, 2].map((n) => (
        <div
          key={n}
          className="flex h-[100px] gap-[14px] rounded-card border border-line bg-surface p-[10px]"
        >
          <div className="h-[75px] w-[75px] shrink-0 rounded-[14px] bg-[#D8DFDC]" />
          <div className="flex flex-1 flex-col justify-center gap-[10px] py-[5px]">
            <div className="h-[19px] w-3/5 rounded-[6px] bg-[#D8DFDC]" />
            <div className="h-[17px] w-[100px] rounded-[6px] bg-[#D8DFDC]" />
            <div className="h-[16px] w-[109px] rounded-[6px] bg-[#D8DFDC]" />
          </div>
        </div>
      ))}
    </div>
  )
}

function SpotError({
  kind,
  onRetry,
}: {
  kind: 'network' | 'server' | 'generic'
  onRetry: () => void
}) {
  const { t } = useI18n()
  const Icon = kind === 'network' ? WifiOff : kind === 'server' ? ServerCrash : OctagonAlert
  const bodyKey =
    kind === 'network'
      ? 'home.loadErrorNetwork'
      : kind === 'server'
        ? 'home.loadErrorServer'
        : 'home.loadErrorGeneric'

  return (
    <div
      role="alert"
      className="flex w-full max-w-[372px] flex-col items-center gap-[15px] rounded-card border border-line bg-surface px-[25px] py-5 text-center"
    >
      <Icon size={80} strokeWidth={2} className="text-ink" aria-hidden="true" />
      <h2 className="font-heading text-[20px] font-medium text-ink">{t('home.loadErrorTitle')}</h2>
      <p className="font-heading text-xs font-medium leading-[14px] text-muted">{t(bodyKey)}</p>
      <button
        type="button"
        onClick={onRetry}
        className="flex h-[34px] items-center rounded-[50px] border border-line bg-accent-soft px-[15px] font-heading text-sm font-medium text-ink"
      >
        {t('common.retry')}
      </button>
    </div>
  )
}

export function SpotPage() {
  const { t } = useI18n()
  const geo = useGeolocation()
  const hasGeo = geo.lat !== undefined && geo.lng !== undefined
  const origin = hasGeo ? { lat: geo.lat as number, lng: geo.lng as number } : undefined
  const walkQuery = useWalkMatrix(origin)
  const walkById = useMemo(
    () => new Map((walkQuery.data?.data.pois || []).map((entry) => [entry.identifier, entry])),
    [walkQuery.data],
  )
  const metricFor = (poi: POI) => {
    if (!origin) return {}
    const hit = walkById.get(poi.identifier)
    if (hit) {
      return {
        distanceM: hit.distance_m,
        durationS: hit.duration_s,
        estimate: walkQuery.data?.data.source !== 'ors',
      }
    }
    const distance = distanceMeters(origin.lat, origin.lng, poi.latitude, poi.longitude)
    return { distanceM: distance, durationS: distance / WALKING_MPS, estimate: true }
  }
  const [query, setQuery] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const param = Number(searchParams.get('kategori'))
  const kategoriId = Number.isInteger(param) && param > 0 ? param : undefined
  const poiQuery = usePOI()
  const kategoriQuery = useKategori()
  const { data: poiData } = poiQuery
  const { data: kategoriData } = kategoriQuery
  const chipRowRef = useRef<HTMLDivElement>(null)
  const [chipScroll, setChipScroll] = useState({ left: false, right: false })
  const updateChipScroll = () => {
    const el = chipRowRef.current
    if (!el) return
    // ponytail: hanya re-render saat status tepi berubah, bukan tiap piksel scroll.
    setChipScroll((prev) => {
      const left = el.scrollLeft > 1
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      return prev.left === left && prev.right === right ? prev : { left, right }
    })
  }
  useEffect(() => {
    updateChipScroll()
    const onResize = () => updateChipScroll()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [kategoriData])

  const loading =
    (poiQuery.isPending && !poiData) || (kategoriQuery.isPending && !kategoriData)
  const queryError = poiQuery.error || kategoriQuery.error
  const errorStatus = (queryError as Error & { status?: number } | null)?.status
  const errorKind: 'network' | 'server' | 'generic' = !queryError
    ? 'generic'
    : queryError instanceof TypeError
      ? 'network'
      : (errorStatus !== undefined && errorStatus >= 500) || /^HTTP 5\d\d/.test(queryError.message)
        ? 'server'
        : 'generic'
  const retryData = () => {
    if (poiQuery.isError) void poiQuery.refetch()
    if (kategoriQuery.isError) void kategoriQuery.refetch()
  }

  const pois = useMemo(() => {
    let list = poiData?.data || []
    if (query.trim()) {
      const needle = query.trim().toLowerCase()
      list = list.filter((poi) => poi.nama.toLowerCase().includes(needle))
    }
    // ponytail: kategori difilter dari data yang sudah di-fetch; tanpa query key baru.
    if (kategoriId !== undefined) {
      list = list.filter((poi) => poi.kategori.id === kategoriId)
    }
    return hasGeo
      ? nearestPOIs(list, geo.lat!, geo.lng!)
      : [...list].sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
  }, [poiData, query, kategoriId, hasGeo, geo.lat, geo.lng])

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface-raised">
      <div className="relative mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <header className="absolute inset-x-0 top-0 z-20 flex flex-col gap-[15px] rounded-b-[32px] bg-accent p-[15px]">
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
          {kategoriQuery.isPending && !kategoriData ? (
            <div
              data-testid="spot-chip-skeleton"
              aria-hidden="true"
              className="flex items-center gap-[10px] px-[5px]"
            >
              <span className="h-[29px] w-[69px] rounded-pill border border-line bg-accent-soft" />
              <span className="h-[17px] w-[100px] rounded-[6px] bg-[#D8DFDC]" />
              <span className="h-[17px] w-[100px] rounded-[6px] bg-[#D8DFDC]" />
            </div>
          ) : (
            <div className="relative">
              <div
                ref={chipRowRef}
                onScroll={updateChipScroll}
                className="scrollbar-none flex items-center gap-[10px] overflow-x-auto px-[5px]"
              >
                <button
                  type="button"
                  aria-pressed={!kategoriId}
                  onClick={() => setSearchParams({})}
                  className={`inline-flex h-[29px] shrink-0 items-center whitespace-nowrap rounded-pill font-heading px-[10px] text-[14px] font-medium leading-[17px] ${
                    !kategoriId
                      ? 'border border-line bg-accent-soft text-ink'
                      : 'bg-surface/20 text-muted'
                  }`}
                >
                  {t('spot.all')}
                </button>
                {(kategoriData?.data || []).map((kategori) => (
                  <button
                    key={kategori.id}
                    type="button"
                    aria-pressed={kategoriId === kategori.id}
                    onClick={() => setSearchParams({ kategori: String(kategori.id) })}
                    className={`inline-flex h-[29px] shrink-0 items-center whitespace-nowrap rounded-pill font-heading px-[10px] text-[14px] font-medium leading-[17px] ${
                      kategoriId === kategori.id
                        ? 'border border-line bg-accent-soft text-ink'
                        : 'bg-surface/20 text-muted'
                    }`}
                  >
                    {kategori.nama}
                  </button>
                ))}
              </div>
              <div
                data-testid="spot-chip-fade-left"
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-accent to-transparent transition-opacity duration-150 ${
                  chipScroll.left ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <div
                data-testid="spot-chip-fade-right"
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-accent to-transparent transition-opacity duration-150 ${
                  chipScroll.right ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </div>
          )}
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none pt-[124px]">
          {loading ? (
            <SpotSkeleton />
        ) : queryError ? (
          <div className="flex flex-1 items-center justify-center px-[15px] pb-[15px]">
            <SpotError kind={errorKind} onRetry={retryData} />
          </div>
        ) : (
          <div className="flex flex-col gap-[12px] px-[15px] py-[15px]">
            {pois.map((poi) => (
              <PoiCard key={poi.identifier} poi={poi} {...metricFor(poi)} />
            ))}
            {!pois.length && <p className="text-sm text-muted">{t('home.empty')}</p>}
          </div>
        )}
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
