import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, CircleCheckBig, Footprints, Heart, MapPin, MapPinCheck, Route as RouteIcon, Timer, TriangleAlert, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useKategori, usePOI } from '../api/hooks'
import type { POI } from '../api/types'
import { BottomNav } from '../components/BottomNav'
import { SportShoeIcon } from '../components/icons/SportShoeIcon'
import { PoiCard } from '../components/PoiCard'
import { useGeolocation } from '../hooks/useGeolocation'
import { useVisited } from '../hooks/useVisited'
import { LANGUAGES, useI18n } from '../i18n'
import { distanceMeters, formatDistance, nearestPOIs } from '../utils/distance'
import { progressPhases, routeEstimate, topPopular } from '../utils/home'

function Meta({ poi, distanceM, showLikes = true }: { poi: POI; distanceM: number; showLikes?: boolean }) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-3 text-xs text-muted">
      <span className="flex items-center gap-1">
        <RouteIcon size={14} aria-hidden="true" />
        {formatDistance(distanceM)}
      </span>
      <span className="flex items-center gap-1" title={t('home.walkEstimate')}>
        <Timer size={14} aria-hidden="true" />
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
      <h2 className="font-heading text-base font-medium text-ink">{title}</h2>
      {action && (
        <Link to="/spot" className="font-heading text-sm font-medium text-accent">
          {action}
        </Link>
      )}
    </div>
  )
}

export function HomePage() {
  const { t, lang, setLang } = useI18n()
  const geo = useGeolocation()
  const { data: poiData } = usePOI()
  const { data: kategoriData } = useKategori()
  const [greeting] = useState(() => {
    const hour = new Date().getHours()
    return hour < 11 ? 'morning' : hour < 15 ? 'afternoon' : 'evening'
  })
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

  const pois = poiData?.data || []
  const visited = useVisited()
  const visitedCount = Math.min(visited.length, pois.length)
  const total = pois.length
  const hasGeo = geo.lat !== undefined && geo.lng !== undefined
  const distanceFor = (poi: POI) =>
    hasGeo
      ? distanceMeters(geo.lat!, geo.lng!, poi.latitude, poi.longitude)
      : distanceMeters(-7.521, 109.2945, poi.latitude, poi.longitude)
  const byName = (a: POI, b: POI) => a.nama.localeCompare(b.nama, 'id')
  const ordered = hasGeo ? nearestPOIs(pois, geo.lat!, geo.lng!) : [...pois].sort(byName)
  const nearby = ordered.slice(0, 3)
  const nearbyIds = new Set(nearby.map((poi) => poi.identifier))
  const unvisited = ordered.filter(
    (poi) => !nearbyIds.has(poi.identifier) && !visited.includes(poi.identifier),
  )
  const recommended = unvisited.length ? unvisited.slice(0, 5) : ordered.slice(3, 8)

  // ponytail: tanpa data POI, pakai 5 dot per fase seperti referensi FigCraft.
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

  const routes = (kategoriData?.data || []).map((kategori) => {
    const inCategory = pois.filter((poi) => poi.kategori.id === kategori.id)
    const sorted = hasGeo ? nearestPOIs(inCategory, geo.lat!, geo.lng!) : [...inCategory].sort(byName)
    return {
      kategori,
      pois: sorted,
      // ponytail: total rute memakai urutan abjad tetap agar tidak berubah saat GPS ditolak.
      estimate: routeEstimate([...inCategory].sort(byName)),
    }
  })

  return (
    <div className="flex min-h-dvh w-full flex-col bg-surface-raised">
      <div className="mx-auto w-full max-w-[800px] flex-1 pb-6">
        <div
          className="flex flex-col rounded-b-[50px] bg-accent px-[30px] pb-[50px] pt-[15px]"
          style={{ boxShadow: '0 4px 4px 0 rgba(0,0,0,0.25)' }}
        >
          {/* ponytail: <details> cukup untuk buka/tutup pilihan bahasa, tanpa state. */}
          <details ref={langMenu} className="relative self-end">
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
              <ChevronDown size={16} strokeWidth={1.33} className="text-muted" aria-hidden="true" />
            </summary>
            <div className="absolute right-0 top-[34px] z-10 flex w-max max-w-[calc(100vw-60px)] flex-col rounded-card border border-line bg-surface p-[10px] shadow-lg">
              {LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={(event) => {
                    setLang(item.code)
                    event.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                  className={`flex h-[39px] items-center gap-[5px] rounded-[14px] p-[10px] text-left font-heading text-[14px] font-medium text-ink ${
                    item.code === lang ? 'bg-[#D8DFDC]' : ''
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
          <div className="flex flex-col gap-[15px]">
            <h1 className="font-heading text-[24px] font-bold text-ink">{t(`home.${greeting}`)}</h1>
            <p className="font-heading text-sm font-medium leading-[17px] text-ink">
              {t('home.heroSubtitle')}
            </p>
          </div>
        </div>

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
                          className={`h-[14px] w-4 rounded-[100px] ${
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
          <div className="mx-[15px] mt-5 flex flex-col items-center gap-[5px] rounded-card border border-line bg-surface p-[10px] text-center">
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
            {!pois.length && <p className="text-sm text-muted">{t('home.empty')}</p>}
          </div>
        </section>

        <section className="mt-5 flex flex-col gap-5">
          <SectionHeader title={t('home.routeCategory')} />
          <div className="flex snap-x snap-mandatory scroll-px-[15px] scroll-smooth items-start gap-[10px] overflow-x-auto px-[15px] pb-2">
            {routes.map(({ kategori, pois: items, estimate }, index) => {
              const shown = items.slice(0, 5)
              const done = shown.filter((poi) => visited.includes(poi.identifier)).length
              return (
                <div
                  key={kategori.id}
                  className={`min-w-[355px] max-w-[355px] shrink-0 overflow-hidden rounded-card border border-line bg-white ${
                    index === 0 ? 'snap-start' : index === routes.length - 1 ? 'snap-end' : 'snap-center'
                  }`}
                >
                  <div className="flex items-center justify-between bg-accent p-5">
                    <div>
                      <p className="font-heading text-base font-medium text-ink">{kategori.nama}</p>
                      <div className="mt-[10px] flex items-center gap-[5px] font-heading text-xs font-medium text-ink">
                        <span className="flex items-center gap-[5px]">
                          <RouteIcon size={16} aria-hidden="true" />
                          {formatDistance(estimate.distanceM)}
                        </span>
                        <span className="flex items-center gap-[5px]" title={t('home.walkEstimate')}>
                          <Timer size={16} aria-hidden="true" />
                          {Math.max(1, Math.round(estimate.durationS / 60))} m
                        </span>
                        <span className="flex items-center gap-[5px]">
                          <MapPin size={16} aria-hidden="true" />
                          {items.length} {t('spot.count')}
                        </span>
                      </div>
                    </div>
                    <Link
                      to={`/map?poi=${estimate.identifiers.join(',')}`}
                      className="flex h-[34px] items-center rounded-[50px] border border-line bg-accent-soft px-[15px] font-heading text-sm font-medium text-ink"
                    >
                      {t('home.startRoute')}
                    </Link>
                  </div>
                  <div className="flex flex-col gap-[2px] bg-[#D8DFDC]/50">
                    {shown.map((poi, index) => (
                      <Link
                        key={poi.identifier}
                        to={`/poi/${poi.identifier}`}
                        className="flex h-[44px] items-center gap-[10px] bg-white px-[10px]"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-accent-soft font-heading text-base font-medium text-ink">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-heading text-sm font-medium text-ink">
                          {poi.nama}
                        </span>
                        <span className="shrink-0 font-heading text-xs font-medium text-muted">
                          {hasGeo
                            ? formatDistance(
                                distanceMeters(geo.lat!, geo.lng!, poi.latitude, poi.longitude),
                              )
                            : '- km'}
                        </span>
                      </Link>
                    ))}
                    <div className="flex min-h-[37px] items-center justify-between bg-white px-[10px] py-[10px]">
                      {items.length > shown.length && (
                        <Link
                          to={`/spot?kategori=${kategori.id}`}
                          className="font-heading text-sm font-medium text-accent"
                        >
                          {t('home.moreSites', { n: items.length - shown.length })}
                        </Link>
                      )}
                      <span className="ml-auto flex items-center gap-[5px] font-heading text-xs font-medium text-muted">
                        <MapPinCheck size={16} aria-hidden="true" />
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
