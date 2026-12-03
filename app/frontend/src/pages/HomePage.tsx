import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronRight, CircleCheckBig, Footprints, Heart, MapPinned, MapPinCheck, OctagonAlert, Route as RouteIcon, ServerCrash, ThumbsUp, Timer, TriangleAlert, Trophy, WifiOff } from 'lucide-react'
import { useQueries } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useKategori, useNarasi, usePOI, useWalkMatrix } from '../api/hooks'
import { api } from '../api/client'
import type { POI } from '../api/types'
import { BottomNav } from '../components/BottomNav'
import { SportShoeIcon } from '../components/icons/SportShoeIcon'
import { PoiCard } from '../components/PoiCard'
import { useGreeting } from '../hooks/useGreeting'
import { useGeolocation } from '../hooks/useGeolocation'
import { useVisited } from '../hooks/useVisited'
import { LANGUAGES, useI18n } from '../i18n'
import { distanceMeters, formatDistance, nearestPOIs, snapOrigin, WALKING_MPS, walkMinutes } from '../utils/distance'
import { progressPhases, routeEstimate, topPopular } from '../utils/home'

type WalkMetric = { distanceM?: number; durationS?: number; estimate?: boolean }

function MetricValue({ metric }: { metric: WalkMetric }) {
  const { t } = useI18n()
  const title = metric.estimate ? t('home.walkEstimate') : undefined
  return (
    <>
      <span className="flex shrink-0 items-center gap-[5px] whitespace-nowrap" title={title}>
        <RouteIcon size={16} aria-hidden="true" />
        {metric.distanceM !== undefined
          ? `${metric.estimate ? '≈' : ''}${formatDistance(metric.distanceM)}`
          : '- km'}
      </span>
      <span className="flex shrink-0 items-center gap-[5px] whitespace-nowrap" title={title}>
        <Timer size={16} aria-hidden="true" />
        {metric.durationS !== undefined
          ? `${metric.estimate ? '≈' : ''}${t('map.minutes', { n: walkMinutes(metric.durationS) })}`
          : '-'}
      </span>
    </>
  )
}

function Meta({ poi, metric, showLikes = true, showDistance = true }: { poi: POI; metric: WalkMetric; showLikes?: boolean; showDistance?: boolean }) {
  return (
    <div className="flex items-center gap-[5px] text-xs font-medium text-muted">
      {showDistance && <MetricValue metric={metric} />}
      {showLikes && (
        <span className="flex items-center gap-[5px] text-ink">
          <Heart size={16} aria-hidden="true" />
          {poi.like_count}
        </span>
      )}
    </div>
  )
}

function SectionHeader({ title, action }: { title: string; action?: string }) {
  return (
    <div className="flex items-center justify-between px-[15px]">
      <h2 className="font-heading text-base font-medium text-ink">{title}</h2>
      {action && (
        <Link to="/spot" className="font-heading text-sm font-medium text-accent">
          {action}
        </Link>
      )}
    </div>
  )
}

function Sk({ className }: { className: string }) {
  return <div aria-hidden="true" className={`rounded-[6px] bg-[#D8DFDC] ${className}`} />
}

function HomeSkeleton() {
  return (
    <div className="mt-5 flex flex-col gap-5" aria-hidden="true">
      <div className="mx-[15px] h-[207px] rounded-card border border-line bg-white p-[15px]">
        <div className="flex justify-between">
          <Sk className="h-[19px] w-[120px]" />
          <Sk className="h-[23px] w-[50px] rounded-[50px] bg-[#E2E2DC]" />
        </div>
        <div className="mt-[15px] flex gap-[5px]">
          <Sk className="h-[38px] w-5" />
          <Sk className="h-[17px] w-[26px]" />
          <Sk className="h-[24px] w-5" />
          <Sk className="h-[17px] w-8" />
        </div>
        <div className="mt-[15px] flex justify-between">
          {[0, 1, 2].map((col) => (
            <div key={col} className="flex gap-[5px]">
              {[0, 1, 2, 3, 4].map((dot) => (
                <Sk key={dot} className="h-[14px] w-4 rounded-[100px]" />
              ))}
            </div>
          ))}
        </div>
        <Sk className="mt-[15px] h-[28px] w-full" />
      </div>
      <div className="flex flex-col gap-[12px] px-[15px]">
        {[0, 1, 2].map((card) => (
          <div key={card} className="flex h-[100px] gap-[14px] rounded-card border border-line bg-white p-[10px]">
            <Sk className="h-[75px] w-[75px] rounded-[14px]" />
            <div className="flex flex-1 flex-col gap-[10px] py-[5px]">
              <Sk className="h-[19px] w-[261px] max-w-full" />
              <Sk className="h-[17px] w-[100px]" />
              <Sk className="h-[16px] w-[109px]" />
            </div>
          </div>
        ))}
      </div>
      <div className="mx-[15px] h-[354px] rounded-card border border-line bg-white">
        <div className="flex h-[85px] items-center justify-between bg-accent p-5">
          <Sk className="h-[45px] w-[174px] bg-[#E8DCB0]" />
          <Sk className="h-[34px] w-[97px] rounded-[50px] bg-[#E8DCB0]" />
        </div>
        <div className="flex flex-col gap-[2px] bg-[#D8DFDC]/50 p-[10px]">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="flex h-[44px] items-center gap-[10px] bg-white px-[10px]">
              <Sk className="h-6 w-6 rounded-[100px] bg-[#E8DCB0]" />
              <Sk className="h-[24px] flex-1" />
              <Sk className="h-[14px] w-[47px]" />
            </div>
          ))}
          <div className="flex h-[37px] items-center justify-between bg-white px-[10px]">
            <Sk className="h-[17px] w-[103px] bg-[#E8DCB0]" />
            <Sk className="h-[16px] w-[107px]" />
          </div>
        </div>
      </div>
      <div className="mx-[15px] h-[409px] rounded-card border border-line bg-white p-[15px]">
        <Sk className="h-[200px] w-full rounded-[14px]" />
        <Sk className="mt-[10px] h-[19px] w-full" />
        <Sk className="mt-[10px] h-[17px] w-[134px]" />
        <Sk className="mt-[10px] h-[56px] w-full" />
        <Sk className="mt-[10px] h-[35px] w-[133px] rounded-[14px] bg-[#E8DCB0]" />
      </div>
      <div className="mx-[15px] flex h-[248px] flex-col justify-end rounded-card bg-[#D8DFDC] p-5">
        <Sk className="h-[17px] w-full" />
        <Sk className="mt-[10px] h-[48px] w-full" />
      </div>
    </div>
  )
}

function ErrorCard({ kind, onRetry }: { kind: 'network' | 'server' | 'generic'; onRetry: () => void }) {
  const { t } = useI18n()
  const Icon = kind === 'network' ? WifiOff : kind === 'server' ? ServerCrash : OctagonAlert
  const bodyKey = kind === 'network'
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

function RecommendedCard({
  poi,
  metric,
  mapTo,
  snapClass,
  delayMs,
}: {
  poi: POI
  metric: WalkMetric
  mapTo: string
  snapClass: string
  delayMs: number
}) {
  const { t, lang } = useI18n()
  const { data: narasi, isPending } = useNarasi(poi.identifier, lang)

  return (
    <article
      style={{ animationDelay: `${delayMs}ms` }}
      className={`min-w-[280px] w-full max-w-[min(500px,calc(100vw-60px))] shrink-0 animate-hero-fade-up rounded-card border border-line bg-white p-[15px] ${snapClass}`}
    >
      {poi.galeri_urls[0] ? (
        <img
          src={poi.galeri_urls[0]}
          alt=""
          className="h-[200px] w-full rounded-[14px] object-cover"
        />
      ) : (
        <div className="h-[200px] w-full rounded-[14px] bg-[#BB2222]" aria-hidden="true" />
      )}
      <div className="mt-[10px] flex flex-col gap-[10px]">
        <h3 className="truncate font-heading text-base font-medium text-ink">{poi.nama}</h3>
        <div className="flex items-center justify-between gap-[10px]">
          <p className="font-heading text-sm font-medium text-ink">{poi.kategori.nama}</p>
          <Meta poi={poi} metric={metric} showLikes={false} />
        </div>
        {isPending ? (
          <div className="flex flex-col gap-[5px]" aria-hidden="true">
            <Sk className="h-[12px] w-full" />
            <Sk className="h-[12px] w-full" />
            <Sk className="h-[12px] w-full" />
            <Sk className="h-[12px] w-[60%]" />
          </div>
        ) : narasi?.teks_narasi ? (
          <p className="line-clamp-4 text-justify font-heading text-xs font-medium text-muted">
            {narasi.teks_narasi}
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-[10px] py-[5px]">
          <Link
            to={mapTo}
            className="flex h-[35px] items-center justify-center gap-[7.5px] whitespace-nowrap rounded-[14px] border border-line bg-accent-soft px-[12.5px] font-heading text-sm font-medium text-ink"
          >
            <MapPinned size={20} aria-hidden="true" />
            {t('home.seeOnMap')}
          </Link>
          <span className="flex items-center gap-[5px] font-heading text-xs font-medium text-ink">
            <ThumbsUp size={16} aria-hidden="true" />
            {t('home.recommendedShort')}
          </span>
        </div>
      </div>
    </article>
  )
}

export function HomePage() {
  const { t, lang, setLang } = useI18n()
  const geo = useGeolocation()
  const poiQuery = usePOI()
  const kategoriQuery = useKategori()
  const { data: poiData } = poiQuery
  const { data: kategoriData } = kategoriQuery
  const greeting = useGreeting()
  const langMenu = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const menu = langMenu.current
      if (menu && !menu.contains(event.target as Node)) menu.open = false
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && langMenu.current) langMenu.current.open = false
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const loading = poiQuery.isPending || kategoriQuery.isPending
  const queryError = poiQuery.error || kategoriQuery.error
  const retryData = () => {
    if (poiQuery.isError) void poiQuery.refetch()
    if (kategoriQuery.isError) void kategoriQuery.refetch()
  }
  const errorStatus = (queryError as Error & { status?: number } | null)?.status
  const errorKind: 'network' | 'server' | 'generic' = !queryError
    ? 'generic'
    : queryError instanceof TypeError
      ? 'network'
      : (errorStatus !== undefined && errorStatus >= 500) || /^HTTP 5\d\d/.test(queryError.message)
        ? 'server'
        : 'generic'

  const pois = poiData?.data || []
  const visited = useVisited()
  const visitedCount = Math.min(visited.length, pois.length)
  const total = pois.length
  const hasGeo = geo.lat !== undefined && geo.lng !== undefined
  const origin = hasGeo ? { lat: geo.lat as number, lng: geo.lng as number } : undefined
  const apiOrigin = origin ? snapOrigin(origin) : undefined
  const walkQuery = useWalkMatrix(origin)
  // ponytail: defer the four category route calls until the cards are on screen.
  const [categoriesInView, setCategoriesInView] = useState(false)
  const categorySection = useRef<HTMLElement>(null)
  useEffect(() => {
    const node = categorySection.current
    if (!node || categoriesInView) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setCategoriesInView(true)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [loading, categoriesInView])
  const walkById = useMemo(
    () => new Map((walkQuery.data?.data.pois || []).map((entry) => [entry.identifier, entry])),
    [walkQuery.data],
  )
  const metricFor = (poi: POI): WalkMetric => {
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
  const byName = (a: POI, b: POI) => a.nama.localeCompare(b.nama, 'id')
  const ordered = hasGeo ? nearestPOIs(pois, geo.lat!, geo.lng!) : [...pois].sort(byName)
  const nearby = ordered.slice(0, 3)
  const nearbyIds = new Set(nearby.map((poi) => poi.identifier))
  const unvisited = ordered.filter(
    (poi) => !nearbyIds.has(poi.identifier) && !visited.includes(poi.identifier),
  )
  const recommended = unvisited.length ? unvisited.slice(0, 5) : ordered.slice(3, 8)

  // ponytail: with no POI data, fall back to 5 dots per phase as in the FigCraft reference.
  const phases = total > 0 ? progressPhases(total) : [5, 5, 5]
  const boundaries = [0, phases[0], phases[0] + phases[1], total]
  const phaseFilled = phases.map((size, index) =>
    Math.min(size, Math.max(0, visitedCount - boundaries[index])),
  )
  const nextIndex = total > 0
    ? phases.findIndex((size, index) => size > 0 && visitedCount < boundaries[index + 1])
    : -1
  const phaseLabels = [t('home.phase1'), t('home.phase2'), t('home.phase3')]
  const phaseIcons = [Footprints, SportShoeIcon, Trophy]

  const popularBase = topPopular(pois, 5)
  // ponytail: dev-only preview for checking 2-line truncation on the popular card.
  const popular = import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get('preview') === 'truncate' &&
    popularBase.length
    ? popularBase.map((poi, index) =>
        index === 0
          ? {
              ...poi,
              nama: 'Museum Wayang Sendang Mas Banyumas Banyumas Kota Lama Banyumas',
            }
          : poi,
      )
    : popularBase

  const routes = (kategoriData?.data || []).map((kategori) => {
    const inCategory = pois.filter((poi) => poi.kategori.id === kategori.id)
    const sorted = hasGeo ? nearestPOIs(inCategory, geo.lat!, geo.lng!) : [...inCategory].sort(byName)
    return {
      kategori,
      pois: sorted,
      // Nearest-first from the visitor; alphabetical only without a GPS fix.
      estimate: routeEstimate(sorted, origin),
    }
  })

  // One route request per category card, sharing the map's query key so the
  // header and the route bar use exactly the same numbers.
  const routeQueries = useQueries({
    queries: routes.map(({ pois: items }) => {
      const ids = items.map((poi) => poi.identifier)
      return {
        queryKey: ['rute', ids.join(','), apiOrigin ? `${apiOrigin.lat},${apiOrigin.lng}` : ''],
        queryFn: () => api.rute(ids, apiOrigin),
        enabled: categoriesInView && Boolean(origin) && ids.length >= 2,
      }
    }),
  })

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-surface-raised">
      <div className="mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none pb-[15px]">
        <div
          className="flex shrink-0 flex-col rounded-b-[50px] bg-accent px-[30px] pb-[50px] pt-[15px]"
          style={{ boxShadow: '0 4px 4px 0 rgba(0,0,0,0.25)' }}
        >
          {/* ponytail: <details> handles the language menu without extra state. */}
          <details ref={langMenu} className="group relative z-20 self-end animate-hero-fade-up-delayed">
            <summary
              aria-label={t('about.language')}
              className="flex h-[30px] cursor-pointer list-none items-center gap-[5px] rounded-[100px] border border-line bg-accent-soft pl-[15px] pr-[10px] [&::-webkit-details-marker]:hidden"
            >
              <img
                src={LANGUAGES.find((item) => item.code === lang)?.flag}
                alt=""
                className="h-[18px] w-6 rounded-[4px] border border-line object-cover"
              />
              <span className="font-heading text-[14px] font-medium leading-none text-ink">
                {lang.toUpperCase()}
              </span>
              <ChevronRight
                size={16}
                className="text-muted motion-safe:transition-transform motion-safe:duration-150 group-open:rotate-90"
                aria-hidden="true"
              />
            </summary>
            <div className="absolute right-0 top-[34px] z-10 flex w-max max-w-[calc(100vw-60px)] flex-col rounded-card border border-line bg-surface p-[10px] shadow-lg motion-safe:group-open:animate-[fade-in_150ms_ease-out_both]">
              {LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={(event) => {
                    setLang(item.code)
                    event.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                  className={`flex h-[39px] items-center gap-[5px] rounded-[14px] p-[10px] text-left font-heading text-[14px] font-medium text-ink ${
                    item.code === lang ? 'bg-surface-raised' : ''
                  }`}
                >
                  <span className="flex items-center gap-[10px]">
                    <img src={item.flag} alt="" className="h-[18px] w-6 rounded-[4px] border border-line object-cover" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.code === lang && <Check size={16} className="ml-auto text-muted" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </details>
          <div className="flex flex-col gap-[15px] animate-hero-fade-up">
            <h1 className="font-heading text-[24px] font-bold text-ink">{t(`home.${greeting}`)}</h1>
            <p className="font-heading text-sm font-medium leading-[17px] text-ink">
              {t('home.heroSubtitle')}
            </p>
          </div>
        </div>

          {loading ? (
            <HomeSkeleton />
          ) : queryError ? (
            <div className="flex flex-1 items-center justify-center px-[15px]">
              <ErrorCard kind={errorKind} onRetry={retryData} />
            </div>
          ) : (
          <div className="motion-safe:animate-[fade-in_200ms_ease-out]">
        <section className="mx-[15px] mt-5 rounded-card border border-line bg-white p-[15px]">
          <div className="flex items-center justify-between">
            <p className="font-heading text-base font-medium text-ink">{t('home.visited')}</p>
            <span className="inline-flex h-[23px] items-center justify-center rounded-[50px] border border-line bg-[#E2E2DC] px-[7.5px] font-heading text-sm font-medium leading-[17px] text-ink">
              {total ? Math.round((visitedCount / total) * 100) : 0}%
            </span>
          </div>
          <div className="mt-[15px] flex items-baseline gap-[5px]">
            <span className="font-heading text-[40px] font-medium leading-none text-ink">{visitedCount}</span>
            <span className="font-heading text-sm font-medium text-ink">{t('home.from')}</span>
            <span className="font-heading text-[20px] font-medium text-ink">{total}</span>
            <span className="font-heading text-sm font-medium text-ink">{t('spot.count')}</span>
          </div>
          <div className="mt-[15px] flex justify-between gap-[5px]">
            {phases.map((size, index) => {
              const complete = size > 0 && visitedCount >= boundaries[index + 1]
              const PhaseIcon = complete ? CircleCheckBig : phaseIcons[index]
              return (
                <div key={phaseLabels[index]} className="flex w-1/3 flex-col items-start gap-[5px]">
                  <div className={`flex w-[100px] flex-col gap-[5px] ${['mr-auto', 'mx-auto', 'ml-auto'][index]}`}>
                    <div className="flex gap-[5px]">
                      {Array.from({ length: size }, (_, dot) => (
                        <span
                          key={dot}
                          className={`h-[14px] w-4 rounded-[100px] transition-colors duration-300 ${
                            dot < phaseFilled[index] ? 'bg-accent' : 'bg-[#D8DFDC]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="flex items-center gap-1 font-heading text-sm font-medium text-ink">
                      <PhaseIcon size={16} className="text-ink" aria-hidden="true" />
                      {phaseLabels[index]}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
          {nextIndex >= 0 && (
            <p className="mt-[15px] font-heading text-xs font-medium leading-[14px] text-muted">
              {t('home.nextPhase', {
                n: boundaries[nextIndex + 1] - visitedCount,
                phase: phaseLabels[nextIndex],
              })}
            </p>
          )}
        </section>

        {geo.error && (
          <div className="mx-[15px] mt-5 flex animate-fade-in-150 flex-col items-center gap-[5px] rounded-card border border-line bg-surface p-[10px] text-center">
            <TriangleAlert size={24} strokeWidth={2} className="text-danger" aria-hidden="true" />
            <p className="font-heading text-base font-medium text-balance text-ink">{t('home.locationDenied')}</p>
            <p className="max-w-[350px] font-heading text-xs font-medium leading-[14px] text-balance text-muted">
              {t('home.locationHint')}
            </p>
            <button
              type="button"
              onClick={geo.retry}
              className="mt-[5px] font-heading text-xs font-medium text-accent underline"
            >
              {t('common.retry')}
            </button>
          </div>
        )}

        <section className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.nearby')} action={t('home.seeAll')} />
          <div className="flex flex-col gap-[12px] px-[15px]">
            {nearby.map((poi) => (
              <PoiCard key={poi.identifier} poi={poi} {...metricFor(poi)} />
            ))}
            {!pois.length && <p className="text-sm text-muted">{t('home.empty')}</p>}
          </div>
        </section>

        <section ref={categorySection} className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.routeCategory')} />
          <div className="flex snap-x snap-mandatory scroll-px-[15px] scroll-smooth items-start gap-[10px] overflow-x-auto px-[15px] pb-2 scrollbar-none">
            {routes.map(({ kategori, pois: items, estimate }, index) => {
              const shown = items.slice(0, 5)
              const done = items.filter((poi) => visited.includes(poi.identifier)).length
              const route = routeQueries[index]?.data?.data
              const headerMetric: WalkMetric = route
                ? {
                    distanceM: route.distance_m,
                    durationS: route.duration_s,
                    estimate: route.fallback,
                  }
                : origin
                  ? {
                      distanceM: estimate.distanceM,
                      durationS: estimate.durationS,
                      estimate: true,
                    }
                  : {}
              return (
                <div
                  key={kategori.id}
                  className={`min-w-[280px] w-full max-w-[min(500px,calc(100vw-60px))] shrink-0 overflow-hidden rounded-card border border-line bg-white ${
                    index === 0 ? 'snap-start' : index === routes.length - 1 ? 'snap-end' : 'snap-center'
                  }`}
                >
                  <div className="flex items-center justify-between gap-[10px] bg-accent p-5">
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-base font-medium text-ink">{kategori.nama}</p>
                      <div className="mt-[10px] flex flex-wrap items-center gap-x-[5px] gap-y-[3px] font-heading text-xs font-medium text-ink">
                        <MetricValue metric={headerMetric} />
                      </div>
                    </div>
                    <Link
                      to={`/map?poi=${estimate.identifiers.join(',')}${
                        origin ? `&origin=${origin.lat},${origin.lng}` : ''
                      }`}
                      className="flex h-[34px] shrink-0 items-center whitespace-nowrap rounded-[50px] border border-line bg-accent-soft px-[15px] font-heading text-sm font-medium text-ink"
                    >
                      {t('home.startRoute')}
                    </Link>
                  </div>
                  <div className="flex flex-col gap-[2px] bg-[#D8DFDC]/50">
                    {shown.map((poi, index) => {
                      const routeDistance = route?.stop_distances_m?.[index]
                      const rowMetric: WalkMetric =
                        routeDistance !== undefined
                          ? { distanceM: routeDistance, estimate: route?.fallback }
                          : metricFor(poi)
                      return (
                        <Link
                          key={poi.identifier}
                          to={`/poi/${poi.identifier}`}
                          className="flex h-[44px] items-center gap-[10px] bg-white px-[10px]"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-accent-soft font-heading text-sm font-medium text-ink">
                            {index + 1}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-heading text-sm font-medium text-ink">
                            {poi.nama}
                          </span>
                          <span className="shrink-0 whitespace-nowrap font-heading text-xs font-medium text-muted">
                            {rowMetric.distanceM !== undefined
                              ? `${rowMetric.estimate ? '≈' : ''}${formatDistance(rowMetric.distanceM)}`
                              : '- km'}
                          </span>
                        </Link>
                      )
                    })}
                    <div className="flex min-h-[37px] items-center justify-between gap-[10px] bg-white px-[10px] py-[10px]">
                      {items.length > shown.length && (
                        <Link
                          to={`/spot?kategori=${kategori.id}`}
                          className="shrink-0 whitespace-nowrap font-heading text-sm font-medium text-accent"
                        >
                          {t('home.moreSites', { n: items.length - shown.length })}
                        </Link>
                      )}
                      <span className="ml-auto flex shrink-0 items-center gap-[5px] whitespace-nowrap font-heading text-xs font-medium text-muted">
                        <MapPinCheck size={16} aria-hidden="true" />
                        {t('home.visitedCount', { visited: done, total: items.length })}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.recommended')} action={t('home.seeAll')} />
          <div className="flex snap-x snap-mandatory scroll-px-[15px] scroll-smooth items-start gap-[10px] overflow-x-auto px-[15px] pb-2 scrollbar-none">
            {recommended.map((poi, index) => (
              <RecommendedCard
                key={poi.identifier}
                poi={poi}
                metric={metricFor(poi)}
                mapTo={`/map?poi=${poi.identifier}`}
                snapClass={
                  index === 0
                    ? 'snap-start'
                    : index === recommended.length - 1
                      ? 'snap-end'
                      : 'snap-center'
                }
                delayMs={Math.min(index, 2) * 40}
              />
            ))}
          </div>
        </section>

        <section className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.popular')} action={t('home.seeAll')} />
          <div className="flex snap-x snap-mandatory scroll-px-[15px] scroll-smooth items-start gap-[10px] overflow-x-auto px-[15px] pb-2 scrollbar-none">
            {popular.map((poi, index) => (
              <Link
                key={poi.identifier}
                to={`/poi/${poi.identifier}`}
                style={{ animationDelay: `${Math.min(index, 2) * 40}ms` }}
                className={`min-w-[280px] w-full max-w-[min(500px,calc(100vw-60px))] shrink-0 animate-hero-fade-up overflow-hidden rounded-card bg-[#BB2222] ${
                  index === 0
                    ? 'snap-start'
                    : index === popular.length - 1
                      ? 'snap-end'
                      : 'snap-center'
                }`}
              >
                <div className="relative h-[248px]">
                  {poi.galeri_urls[0] && (
                    <img
                      src={poi.galeri_urls[0]}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-x-0 bottom-0 flex flex-col gap-[5px] px-5 pb-5 pt-[40px]"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(239,237,233,0.25) 0%, rgba(239,237,233,0.25) 70%, rgba(239,237,233,0) 100%)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-[10px]">
                      <span className="font-heading text-sm font-medium text-ink">{poi.kategori.nama}</span>
                      <Meta poi={poi} metric={metricFor(poi)} showDistance={false} />
                    </div>
                    <h3 className="line-clamp-2 font-heading text-[20px] font-medium leading-[27px] text-ink">
                      {poi.nama}
                    </h3>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
          </div>
        )}
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
