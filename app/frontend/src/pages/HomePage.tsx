import { useState } from 'react'
import { Check, Clock3, Heart, MapPin, Route as RouteIcon, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useKategori, usePOI } from '../api/hooks'
import type { POI } from '../api/types'
import { BottomNav } from '../components/BottomNav'
import { PoiCard } from '../components/PoiCard'
import { useGeolocation } from '../hooks/useGeolocation'
import { useI18n } from '../i18n'
import { distanceMeters, formatDistance, nearestPOIs } from '../utils/distance'
import { progressPhases, routeEstimate, topPopular } from '../utils/home'
import { getVisited } from '../utils/visits'

function Meta({ poi, distanceM, showLikes = true }: { poi: POI; distanceM: number; showLikes?: boolean }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted">
      <span className="flex items-center gap-1">
        <RouteIcon size={14} aria-hidden="true" />
        {formatDistance(distanceM)}
      </span>
      <span className="flex items-center gap-1">
        <Clock3 size={14} aria-hidden="true" />
        {Math.max(1, Math.round(distanceM / 1.25 / 60))} m
      </span>
      {showLikes && (
        <span className="flex items-center gap-1">
          <Heart size={14} aria-hidden="true" />
          {poi.like_count}
        </span>
      )}
    </div>
  )
}

function SectionHeader({ title, action }: { title: string; action?: string }) {
  return (
    <div className="flex items-center justify-between px-[15px]">
      <h2 className="font-heading text-base font-semibold text-ink">{title}</h2>
      {action && (
        <Link to="/spot" className="font-heading text-sm text-accent">
          {action}
        </Link>
      )}
    </div>
  )
}

export function HomePage() {
  const { t } = useI18n()
  const geo = useGeolocation()
  const { data: poiData } = usePOI()
  const { data: kategoriData } = useKategori()
  const [greeting] = useState(() => {
    const hour = new Date().getHours()
    return hour < 11 ? 'morning' : hour < 15 ? 'afternoon' : 'evening'
  })

  const pois = poiData?.data || []
  const visited = getVisited()
  const visitedCount = Math.min(visited.length, pois.length)
  const total = pois.length
  const hasGeo = geo.lat !== undefined && geo.lng !== undefined
  const distanceFor = (poi: POI) =>
    hasGeo
      ? distanceMeters(geo.lat!, geo.lng!, poi.latitude, poi.longitude)
      : distanceMeters(-7.521, 109.2945, poi.latitude, poi.longitude)
  const ordered = hasGeo ? nearestPOIs(pois, geo.lat!, geo.lng!) : pois
  const nearby = ordered.slice(0, 3)
  const nearbyIds = new Set(nearby.map((poi) => poi.identifier))
  const unvisited = ordered.filter(
    (poi) => !nearbyIds.has(poi.identifier) && !visited.includes(poi.identifier),
  )
  const recommended = unvisited.length ? unvisited.slice(0, 5) : ordered.slice(3, 8)

  const phases = progressPhases(total)
  const boundaries = [0, phases[0], phases[0] + phases[1], total]
  const phaseFilled = phases.map((size, index) =>
    Math.min(size, Math.max(0, visitedCount - boundaries[index])),
  )
  const nextIndex = phases.findIndex((size, index) => size > 0 && visitedCount < boundaries[index + 1])
  const phaseLabels = [t('home.phase1'), t('home.phase2'), t('home.phase3')]

  const routes = (kategoriData?.data || []).map((kategori) => {
    const inCategory = pois.filter((poi) => poi.kategori.id === kategori.id)
    const sorted = hasGeo ? nearestPOIs(inCategory, geo.lat!, geo.lng!) : inCategory
    return { kategori, pois: sorted, estimate: routeEstimate(sorted.slice(0, 5)) }
  })

  return (
    <div className="flex min-h-dvh w-full flex-col bg-surface">
      <div className="mx-auto w-full max-w-[800px] flex-1 pb-6">
        <div className="flex min-h-[178px] flex-col gap-[10px] rounded-b-[50px] bg-accent px-[30px] pb-[50px] pt-[50px]">
          <h1 className="font-heading text-2xl font-semibold text-ink">
            {t(`home.${greeting}`)}
          </h1>
          <p className="font-heading text-sm leading-[17px] text-ink">{t('home.heroSubtitle')}</p>
        </div>

        {geo.error && (
          <div className="mx-[15px] mt-5 flex min-h-[131px] flex-col items-center justify-center gap-[5px] rounded-card border border-line bg-white p-[15px] text-center">
            <TriangleAlert size={24} className="text-ink" aria-hidden="true" />
            <p className="font-heading text-base text-ink">{t('home.locationDenied')}</p>
            <p className="max-w-[340px] font-heading text-xs leading-[14px] text-muted">
              {t('home.locationHint')}
            </p>
          </div>
        )}

        <section className="mx-[15px] mt-5 rounded-card border border-line bg-white p-[15px]">
          <div className="flex items-center justify-between">
            <p className="font-heading text-base font-medium text-ink">{t('home.visited')}</p>
            <span className="rounded-[50px] bg-[#E2E2DC] px-[7.5px] py-[2px] font-heading text-sm text-ink">
              {total ? Math.round((visitedCount / total) * 100) : 0}%
            </span>
          </div>
          <div className="mt-[15px] flex items-baseline gap-[2px]">
            <span className="font-heading text-[32px] leading-none text-ink">{visitedCount}</span>
            <span className="font-heading text-sm text-ink">{t('home.from')}</span>
            <span className="font-heading text-xl text-ink">{total}</span>
            <span className="font-heading text-sm text-ink">{t('spot.count')}</span>
          </div>
          <div className="mt-[15px] flex justify-between gap-[5px]">
            {phases.map((size, index) => (
              <div key={phaseLabels[index]} className="flex w-1/3 flex-col items-center gap-[5px]">
                <div className="flex justify-center gap-[5px]">
                  {Array.from({ length: size }, (_, dot) => (
                    <span
                      key={dot}
                      className={`h-[14px] w-4 rounded-[100px] ${
                        dot < phaseFilled[index] ? 'bg-accent' : 'bg-[#D8DFDC]'
                      }`}
                    />
                  ))}
                </div>
                <span className="flex items-center gap-1 font-heading text-xs text-ink">
                  {visitedCount >= boundaries[index + 1] && size > 0 && (
                    <Check size={14} className="text-accent" aria-hidden="true" />
                  )}
                  {phaseLabels[index]}
                </span>
              </div>
            ))}
          </div>
          {nextIndex >= 0 && (
            <p className="mt-[15px] font-heading text-xs leading-[14px] text-muted">
              {t('home.nextPhase', {
                n: boundaries[nextIndex + 1] - visitedCount,
                phase: phaseLabels[nextIndex],
              })}
            </p>
          )}
        </section>

        <section className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.nearby')} action={t('home.seeAll')} />
          <div className="flex flex-col gap-[12px] px-[15px]">
            {nearby.map((poi) => (
              <PoiCard
                key={poi.identifier}
                poi={poi}
                likes={poi.like_count}
                distance={
                  hasGeo
                    ? distanceMeters(geo.lat!, geo.lng!, poi.latitude, poi.longitude)
                    : undefined
                }
              />
            ))}
            {!pois.length && <p className="text-sm text-muted">{t('home.empty')}</p>}
          </div>
        </section>

        <section className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.routeCategory')} />
          <div className="flex gap-[10px] overflow-x-auto px-[15px] pb-2">
            {routes.map(({ kategori, pois: items, estimate }) => {
              const shown = items.slice(0, 5)
              const done = shown.filter((poi) => visited.includes(poi.identifier)).length
              return (
                <div
                  key={kategori.id}
                  className="min-w-[355px] max-w-[355px] shrink-0 overflow-hidden rounded-card bg-white"
                >
                  <div className="flex items-center justify-between bg-accent p-5">
                    <div>
                      <p className="font-heading text-base text-ink">{kategori.nama}</p>
                      <div className="mt-1 flex items-center gap-3 text-xs text-ink">
                        <span className="flex items-center gap-1">
                          <RouteIcon size={14} aria-hidden="true" />
                          {formatDistance(estimate.distanceM)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock3 size={14} aria-hidden="true" />
                          {Math.max(1, Math.round(estimate.durationS / 60))} m
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin size={14} aria-hidden="true" />
                          {items.length} {t('spot.count')}
                        </span>
                      </div>
                    </div>
                    <Link
                      to={`/map?poi=${estimate.identifiers.join(',')}`}
                      className="rounded-[50px] bg-[#E2E2DC] px-3 py-2 font-heading text-sm text-ink"
                    >
                      {t('home.startRoute')}
                    </Link>
                  </div>
                  <div className="flex flex-col gap-[2px] bg-[#D8DFDC] p-[10px]">
                    {shown.map((poi, index) => (
                      <Link
                        key={poi.identifier}
                        to={`/poi/${poi.identifier}`}
                        className="flex items-center gap-[5px] rounded-[10px] bg-white px-[5px] py-[2px] text-sm text-ink"
                      >
                        <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{poi.nama}</span>
                        <span className="shrink-0 text-xs text-muted">
                          {formatDistance(
                            index === 0
                              ? hasGeo
                                ? distanceFor(poi)
                                : 0
                              : distanceMeters(
                                  shown[index - 1].latitude,
                                  shown[index - 1].longitude,
                                  poi.latitude,
                                  poi.longitude,
                                ),
                          )}
                        </span>
                      </Link>
                    ))}
                    <div className="flex items-center justify-between px-[5px] pt-[5px] text-xs">
                      <span className="text-accent">
                        {t('home.moreSites', { n: Math.max(0, items.length - shown.length) })}
                      </span>
                      <span className="text-muted">
                        {t('home.visitedCount', { visited: done, total: shown.length })}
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
          <div className="flex gap-[10px] overflow-x-auto px-[15px] pb-2">
            {recommended.map((poi) => (
              <article
                key={poi.identifier}
                className="min-w-[355px] max-w-[355px] shrink-0 rounded-card border border-line bg-white p-[15px]"
              >
                <div className="h-[200px] rounded-[14px] bg-accent-soft" aria-hidden="true" />
                <div className="mt-[10px] flex flex-col gap-[10px]">
                  <div>
                    <h3 className="truncate font-heading text-base text-ink">{poi.nama}</h3>
                    <p className="text-sm text-ink">{poi.kategori.nama}</p>
                    <Meta poi={poi} distanceM={distanceFor(poi)} />
                  </div>
                  {typeof poi.metadata.deskripsi === 'string' && (
                    <p className="line-clamp-4 text-justify text-xs text-muted">
                      {poi.metadata.deskripsi}
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-[5px]">
                      <Link
                        to={`/map?poi=${nearby[0]?.identifier || poi.identifier},${poi.identifier}`}
                        className="rounded-[50px] bg-accent-soft px-3 py-2 font-heading text-sm text-ink"
                      >
                        {t('home.seeOnMap')}
                      </Link>
                      <Link
                        to={`/poi/${poi.identifier}`}
                        className="font-heading text-sm text-ink"
                      >
                        {t('home.detail')}
                      </Link>
                    </div>
                    <span className="flex items-center gap-1 text-xs text-ink">
                      <Heart size={14} aria-hidden="true" />
                      {poi.like_count}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.popular')} action={t('home.seeAll')} />
          <div className="flex gap-[10px] overflow-x-auto px-[15px] pb-2">
            {topPopular(pois, 5).map((poi, index) => (
              <Link
                key={poi.identifier}
                to={`/poi/${poi.identifier}`}
                className="min-w-[353px] max-w-[353px] shrink-0 overflow-hidden rounded-card bg-accent-soft"
              >
                <div className="relative h-[248px]">
                  <span className="absolute left-3 top-3 rounded-full bg-white/75 px-2 text-sm font-semibold text-ink">
                    {index + 1}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 flex h-[115px] flex-col justify-end gap-[10px] bg-[#EFEDE9] px-5 py-[10px]">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-ink">{poi.kategori.nama}</span>
                      <Meta poi={poi} distanceM={distanceFor(poi)} />
                    </div>
                    <h3 className="line-clamp-2 font-heading text-xl text-ink">{poi.nama}</h3>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
      <BottomNav />
    </div>
  )
}
