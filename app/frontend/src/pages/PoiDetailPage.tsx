import { useEffect, useRef, useState, type ComponentType } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  List,
  MapPin,
  Navigation,
  Route,
  ThumbsUp,
  Timer,
} from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLike, useNarasi, usePOI, usePOIDetail, useWalkMatrix } from '../api/hooks'
import { errorKind } from '../api/errors'
import { useGeolocation } from '../hooks/useGeolocation'
import { useRoutePreference } from '../hooks/useRoutePreference'
import { AudioButton } from '../components/AudioButton'
import { BottomNav } from '../components/BottomNav'
import { ErrorCard } from '../components/ErrorCard'
import { DetailSkeleton } from '../components/RouteSkeleton'
import { PoiImage } from '../components/PoiImage'
import { ImageLightbox } from '../components/ImageLightbox'
import { PoiOverlay } from '../components/PoiOverlay'
import { useImageDevState } from '../dev/imageState'
import { LANGUAGES, useI18n, type Lang } from '../i18n'
import {
  distanceMeters,
  formatDistance,
  nearestPOIs,
  WALKING_MPS,
  walkMinutes,
} from '../utils/distance'
import { kategoriName } from '../utils/kategori'
import { siteName } from '../utils/siteName'
import { recommendedFromOrdered } from '../utils/home'
import { getVisited } from '../utils/visits'

type Tab = 'narration' | 'gallery' | 'other'
type Icon = ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true'; fill?: string }>

const tabs: { key: Tab; icon: Icon; labelKey: string }[] = [
  { key: 'narration', icon: MapPin, labelKey: 'detail.narration' },
  { key: 'gallery', icon: ImageIcon, labelKey: 'detail.gallery' },
  { key: 'other', icon: List, labelKey: 'detail.other' },
]

// Metadata rendered in the "Lainnya" tab, in this order. Keys outside the list
// stay hidden so internal bookkeeping (sumber, validasi_koordinat) never leaks.
const METADATA_KEYS = [
  'tahun_dibangun',
  'fungsi_awal',
  'gaya_arsitektur',
  'arsitek',
  'alamat',
  'pengelola',
  'status_cagar_budaya',
  'jam_operasional',
  'tiket',
]

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function AudioPlayer({ src, lang, onLangChange }: { src: string; lang: Lang; onLangChange?: (lang: Lang) => void }) {
  const { t } = useI18n()
  const audio = useRef<HTMLAudioElement>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [failed, setFailed] = useState(false)

  // ponytail: <details> closes on outside click/Escape without extra state,
  // same pattern as the About page language menu.
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const element = menu.current
      if (element && !element.contains(event.target as Node)) element.open = false
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current) menu.current.open = false
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  // An empty URL (no audio for this language yet) or a media error (404,
  // offline, unsupported codec) both mean the same thing to the visitor.
  const unavailable = !src || failed
  const percent = duration ? (current / duration) * 100 : 0
  const active = LANGUAGES.find((item) => item.code === lang) ?? LANGUAGES[0]

  const seek = (seconds: number) => {
    if (unavailable) return
    if (audio.current) audio.current.currentTime += seconds
  }

  return (
    <div className="h-[100px] w-full rounded-[32px] border border-line bg-surface px-[10px] pb-[10px] pt-5">
      <div className="flex h-[14px] items-center gap-[10px] px-[10px]">
        <span className="w-[29px] shrink-0 text-xs font-medium text-ink">{formatTime(current)}</span>
        <input
          type="range"
          min={0}
          max={duration || 0}
          value={current}
          onChange={(event) => {
            const value = Number(event.target.value)
            if (audio.current) audio.current.currentTime = value
            setCurrent(value)
          }}
          className="h-[12px] flex-1 appearance-none bg-transparent accent-accent disabled:opacity-50"
          aria-label={t('detail.audioProgress')}
          disabled={unavailable}
          style={{
            background: `linear-gradient(to right, var(--accent) ${percent}%, var(--border) ${percent}%)`,
            height: 5,
            borderRadius: 99,
          }}
        />
        <span className="w-[35px] shrink-0 text-right text-xs font-medium text-ink">{formatTime(duration)}</span>
      </div>

      <div className="mt-[10px] flex h-[45px] items-center justify-between pl-[5px] pr-[10px]">
        <div className="flex items-center gap-[7.5px]">
          <AudioButton
            playing={playing}
            unavailable={unavailable}
            onClick={() => {
              const element = audio.current
              if (!element) return
              if (element.paused) void element.play().catch(() => setFailed(true))
              else element.pause()
            }}
          />
          <button
            type="button"
            onClick={() => seek(-5)}
            disabled={unavailable}
            className="w-[35px] text-center text-sm font-medium text-muted disabled:opacity-50"
          >
            -5s
          </button>
          <button
            type="button"
            onClick={() => seek(5)}
            disabled={unavailable}
            className="w-[35px] text-center text-sm font-medium text-muted disabled:opacity-50"
          >
            +5s
          </button>
        </div>

        <details ref={menu} className="group relative">
          <summary
            aria-label={t('detail.audio')}
            className="flex h-[30px] min-w-[92px] cursor-pointer list-none items-center justify-between gap-[5px] rounded-full border border-line bg-surface-raised pl-[15px] pr-[10px] [&::-webkit-details-marker]:hidden"
          >
            <img src={active.flag} alt="" className="h-[18px] w-6 rounded-sm border border-line object-cover" />
            <span className="text-sm font-medium text-ink">{active.code.toUpperCase()}</span>
            <ChevronRight
              size={16}
              aria-hidden="true"
              className="shrink-0 text-muted motion-safe:transition-transform motion-safe:duration-150 group-open:rotate-90"
            />
          </summary>
          <div className="absolute right-0 top-[36px] z-30 flex w-max flex-col rounded-card border border-line bg-surface p-[10px] shadow-lg">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                aria-pressed={item.code === lang}
                onClick={(event) => {
                  onLangChange?.(item.code)
                  event.currentTarget.closest('details')?.removeAttribute('open')
                }}
                className={`flex h-[39px] items-center gap-[10px] rounded-control p-[10px] text-left font-heading text-sm font-medium text-ink ${
                  item.code === lang ? 'bg-surface-raised' : ''
                }`}
              >
                <img src={item.flag} alt="" className="h-[18px] w-6 rounded-sm border border-line object-cover" />
                <span className="whitespace-nowrap">{item.label}</span>
                {item.code === lang && <Check size={16} className="ml-auto text-muted" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </details>
      </div>

      <audio
        ref={audio}
        src={src || undefined}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setFailed(true)}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
      />
    </div>
  )
}

export function PoiDetailPage() {
  const { identifier = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { lang, setLang, t } = useI18n()
  const [tab, setTab] = useState<Tab>('narration')
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [failedUrls, setFailedUrls] = useState<string[]>([])
  const [slide, setSlide] = useState(1)
  const [carouselPaused, setCarouselPaused] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  // Frozen at mount so the Rec label does not flip if the geofence records a
  // visit while this page is open.
  const [visited] = useState(getVisited)
  const poiRequest = usePOIDetail(identifier)
  const { data: listQuery } = usePOI()
  const narasiQuery = useNarasi(identifier, lang)
  const narasi = narasiQuery.data
  const audioLang = LANGUAGES.find((item) => item.code === narasi?.bahasa)?.code ?? lang
  const like = useLike()
  const geo = useGeolocation()
  const { routeApp } = useRoutePreference()
  const origin =
    geo.lat !== undefined && geo.lng !== undefined
      ? { lat: geo.lat, lng: geo.lng }
      : undefined
  const walkQuery = useWalkMatrix(origin)

  const poi = poiRequest.data?.data
  const forcedImage = useImageDevState()
  const gallery = poi?.galeri_urls ?? []
  const slides = gallery.slice(0, 5).filter((name) => !failedUrls.includes(name))
  const count = slides.length
  // A dark scrim only makes sense over a photo; with no photo the hero becomes
  // a light card so the text and the top controls stay readable.
  const overlayTone = forcedImage || count === 0 ? 'placeholder' : 'photo'
  const looping = count > 1
  // Clones keep the swipe continuous: [last, ...slides, first].
  const items = looping ? [slides[count - 1], ...slides, slides[0]] : slides
  const activeDot = looping ? (((slide - 1) % count) + count) % count : Math.min(slide, count - 1)

  // Start on the first real slide, not on the leading clone.
  useEffect(() => {
    const element = track.current
    if (looping && element) element.scrollTo?.({ left: element.clientWidth || 0 })
  }, [looping])

  useEffect(() => () => window.clearTimeout(settle.current), [])

  // Jumping while the finger is still moving fights scroll-snap and strands the
  // strip between two slides, so the teleport waits for the scroll to settle and
  // releases the snap for one tick.
  const teleport = (target: number) => {
    const element = track.current
    if (!element) return
    element.style.scrollSnapType = 'none'
    element.scrollTo?.({ left: target * (element.clientWidth || 1), behavior: 'auto' })
    setSlide(target)
    window.setTimeout(() => {
      element.style.scrollSnapType = ''
    }, 50)
  }

  useEffect(() => {
    const onVisibility = () => setCarouselPaused(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // Autoplay: advance every 5 s. A manual swipe resets the timer because the
  // effect re-runs on every slide change.
  useEffect(() => {
    if (!looping || carouselPaused) return
    const timer = setInterval(() => {
      const element = track.current
      const width = element?.clientWidth || 1
      const next = slide >= count ? 1 : slide + 1
      element?.scrollTo?.({ left: next * width, behavior: 'smooth' })
      setSlide(next)
    }, 5000)
    return () => clearInterval(timer)
  }, [looping, count, slide, carouselPaused])
  const walkHit = (walkQuery.data?.data.pois || []).find(
    (entry) => entry.identifier === poi?.identifier,
  )
  const walk: { distanceM?: number; durationS?: number; estimate?: boolean } = (() => {
    if (!poi || !origin) return {}
    if (walkHit) {
      return {
        distanceM: walkHit.distance_m,
        durationS: walkHit.duration_s,
        estimate: walkQuery.data?.data.source !== 'ors',
      }
    }
    const distance = distanceMeters(origin.lat, origin.lng, poi.latitude, poi.longitude)
    return { distanceM: distance, durationS: distance / WALKING_MPS, estimate: true }
  })()
  // Same placeholder as the Home card when there is no location fix.
  const distanceText =
    walk.distanceM !== undefined
      ? `${walk.estimate ? '≈' : ''}${formatDistance(walk.distanceM)}`
      : '- km'
  const durationText =
    walk.durationS !== undefined
      ? `${walk.estimate ? '≈' : ''}${t('map.minutes', { n: walkMinutes(walk.durationS) })}`
      : t('map.minutes', { n: '-' })

  const allPois = listQuery?.data ?? (poi ? [poi] : [])
  const orderedPois = origin
    ? nearestPOIs(allPois, origin.lat, origin.lng)
    : [...allPois].sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
  const recommended = new Set(
    recommendedFromOrdered(orderedPois, visited).map((item) => item.identifier),
  )

  const externalRoute = routeApp === 'external' || Boolean(geo.error)
  const mapsUrl = poi
    ? `https://www.google.com/maps/dir/?api=1&destination=${poi.latitude},${poi.longitude}&travelmode=walking`
    : '#'
  const openRoute = () => {
    if (!poi) return
    if (externalRoute) {
      window.open(mapsUrl, '_blank', 'noopener')
      return
    }
    navigate(`/map?poi=${encodeURIComponent(poi.identifier)}`)
  }

  if (poiRequest.isLoading) return <DetailSkeleton />
  if (poiRequest.isError || !poi) {
    const status = (poiRequest.error as { status?: number } | null)?.status
    // A vanished identifier is not a network problem; only real failures get retry.
    if (!poiRequest.isError || status === 404) {
      return <div className="p-6 text-sm text-danger">{t('common.notFound')}</div>
    }
    return (
      <div className="flex min-h-dvh items-center justify-center px-[15px]">
        <ErrorCard kind={errorKind(poiRequest.error)} onRetry={() => void poiRequest.refetch()} />
      </div>
    )
  }

  const headerMeta: { key: string; icon: Icon; label: string }[] = [
    { key: 'distance', icon: Route, label: distanceText },
    { key: 'duration', icon: Timer, label: durationText },
    { key: 'likes', icon: Heart, label: String(poi.like_count) },
  ]
  if (recommended.has(poi.identifier)) {
    headerMeta.push({ key: 'rec', icon: ThumbsUp, label: t('home.recommendedShort') })
  }

  const metadataRows: { label: string; value: string }[] = [
    { label: t('detail.meta.name'), value: siteName(poi, t) },
    { label: t('detail.meta.category'), value: kategoriName(poi.kategori.nama, t) },
    {
      label: t('detail.meta.coordinate'),
      value: `${poi.latitude.toFixed(6)}, ${poi.longitude.toFixed(6)}`,
    },
    { label: t('detail.meta.distance'), value: distanceText },
    { label: t('detail.meta.duration'), value: durationText },
    { label: t('detail.meta.likes'), value: String(poi.like_count) },
  ]
  for (const key of METADATA_KEYS) {
    const value = poi.metadata?.[key]
    if (typeof value === 'string' || typeof value === 'number') {
      metadataRows.push({ label: t(`detail.meta.${key}`), value: String(value) })
    }
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-surface-raised">
      <div className="mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-none">
          <div className="flex min-h-full flex-col gap-5">
            {/* Carousel 402x300 */}
            <div
              className="relative shrink-0 overflow-hidden border-b border-line bg-surface"
              style={{ height: 300, borderRadius: '0 0 32px 32px' }}
            >
              <div
                ref={track}
                data-testid="carousel-track"
                className="scrollbar-none flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
                onMouseEnter={() => setCarouselPaused(true)}
                onMouseLeave={() => setCarouselPaused(false)}
                onFocus={() => setCarouselPaused(true)}
                onBlur={() => setCarouselPaused(false)}
                onScroll={(event) => {
                  const element = event.currentTarget
                  const width = element.clientWidth || 1
                  setSlide(Math.round(element.scrollLeft / width))
                  window.clearTimeout(settle.current)
                  settle.current = window.setTimeout(() => {
                    if (!looping) return
                    const index = Math.round(element.scrollLeft / width)
                    if (index <= 0) teleport(count)
                    else if (index >= count + 1) teleport(1)
                  }, 120)
                }}
              >
                {count === 0 ? (
                  <PoiImage
                    identifier={poi.identifier}
                    variant="hero"
                    className="h-full w-full"
                    fill={overlayTone === 'photo' ? 'bg-photo-placeholder' : 'bg-surface'}
                    iconTone={overlayTone === 'photo' ? 'text-white/70' : 'text-muted'}
                    iconSize={32}
                  />
                ) : (
                  items.map((name, index) => {
                    // Edge clones only exist to make the swipe continuous.
                    const clone = looping && (index === 0 || index === items.length - 1)
                    const real = (((index - (looping ? 1 : 0)) % count) + count) % count
                    return (
                      <PoiImage
                        key={`${name}-${index}`}
                        identifier={poi.identifier}
                        basename={name}
                        variant="hero"
                        alt={clone ? '' : t('detail.heroAlt', { name: siteName(poi, t), n: real + 1 })}
                        ariaHidden={clone}
                        loading={index <= 1 ? 'eager' : 'lazy'}
                        fetchPriority={index === 1 || !looping ? 'high' : undefined}
                        fill={overlayTone === 'photo' ? 'bg-photo-placeholder' : 'bg-surface'}
                        iconTone={overlayTone === 'photo' ? 'text-white/70' : 'text-muted'}
                        onError={() => setFailedUrls((current) => [...current, name])}
                        className="h-full w-full shrink-0 snap-center"
                      />
                    )
                  })
                )}
              </div>
              <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between px-[15px] pt-[15px]" style={{ height: 68 }}>
                <button
                  type="button"
                  onClick={() =>
                    location.key === 'default'
                      ? navigate('/home', { replace: true })
                      : navigate(-1)
                  }
                  className="flex items-center justify-center rounded-full bg-white/50"
                  style={{ width: 38, height: 38 }}
                  aria-label={t('detail.back')}
                >
                  <ArrowLeft size={24} aria-hidden="true" />
                </button>
                {count > 0 && (
                  <div className="flex min-w-0 flex-1 items-center justify-center gap-[5px]" aria-hidden="true">
                    {slides.map((url, index) => (
                      <span
                        key={url}
                        data-testid="carousel-dot"
                        className={`h-[7px] w-[7px] rounded-full ${
                          index === activeDot ? 'bg-white/75' : 'bg-line/50'
                        }`}
                      />
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => like.mutate({ identifier: poi.identifier, liked: !poi.liked_by_me })}
                  className="flex items-center justify-center rounded-full"
                  style={{ width: 38, height: 38 }}
                  aria-pressed={poi.liked_by_me}
                  aria-label={t('common.like')}
                  disabled={like.isPending}
                >
                  <Heart
                    size={24}
                    aria-hidden="true"
                    fill={poi.liked_by_me ? '#E91E63' : 'none'}
                    stroke={poi.liked_by_me ? '#E91E63' : 'currentColor'}
                  />
                </button>
              </div>

              <PoiOverlay tone={overlayTone}>
                <p className="text-sm font-medium">{kategoriName(poi.kategori.nama, t)}</p>
                <h1 className="mt-[3px] line-clamp-2 font-heading text-lg font-medium leading-6">{siteName(poi, t)}</h1>
                <div className="mt-1 flex items-center gap-[5px] text-xs font-medium">
                  {headerMeta.map((item) => (
                    <span key={item.key} className="flex items-center gap-[5px]">
                      <item.icon size={16} aria-hidden="true" />
                      {item.label}
                    </span>
                  ))}
                </div>
              </PoiOverlay>
            </div>

            {/* Audio 402x100 */}
            <div className="flex shrink-0 justify-center px-[15px]">
              <AudioPlayer
                key={narasi?.audio_url || ''}
                src={narasi?.audio_url || ''}
                lang={audioLang}
                onLangChange={setLang}
              />
            </div>

            {/* Data situs */}
            <div className="flex flex-1 flex-col overflow-hidden rounded-t-[32px] border-x border-t border-line bg-surface">
              <div className="flex border-b border-line" style={{ height: 45 }}>
                {tabs.map((item, index) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`relative flex flex-1 items-center justify-center before:absolute before:left-0 before:top-1/2 before:h-[30px] before:w-px before:-translate-y-1/2 before:bg-line before:content-[''] ${
                      index === 0 ? 'before:hidden' : ''
                    } ${tab === item.key ? 'bg-accent-soft text-ink' : 'text-muted'}`}
                    style={{ height: 44 }}
                    aria-label={t(item.labelKey)}
                  >
                    <item.icon size={24} aria-hidden="true" />
                  </button>
                ))}
              </div>

              {tab === 'gallery' ? (
                <div data-testid="gallery-grid" className="grid grid-cols-3 gap-[10px] px-5 py-5">
                  {poi.galeri_urls.length ? (
                    poi.galeri_urls.map((name, index) => (
                      <button
                        key={`${name}-${index}`}
                        type="button"
                        data-testid="gallery-thumb"
                        onClick={() => setLightboxIndex(index)}
                        aria-label={`${siteName(poi, t)} ${index + 1}`}
                        className="block aspect-square w-full overflow-hidden rounded-[14px]"
                      >
                        <PoiImage
                          identifier={poi.identifier}
                          basename={name}
                          variant="thumb"
                          alt={`${siteName(poi, t)} ${index + 1}`}
                          className="h-full w-full"
                        />
                      </button>
                    ))
                  ) : (
                    <PoiImage
                      identifier={poi.identifier}
                      variant="thumb"
                      className="aspect-square w-full rounded-[14px]"
                      iconSize={32}
                    />
                  )}
                </div>
              ) : tab === 'other' ? (
                <table className="w-full border-separate border-spacing-y-[5px] bg-surface">
                  <tbody>
                    {metadataRows.map((row) => (
                      <tr key={row.label} className="bg-surface">
                        <td className="w-[1%] whitespace-nowrap px-5 py-[15px] text-sm font-medium text-ink">
                          {row.label}
                        </td>
                        <td className="w-[1%] whitespace-nowrap pl-[5px] pr-3 text-sm font-medium text-ink">:</td>
                        <td className="px-5 py-[15px] text-right text-sm font-medium text-muted">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                narasi?.teks_narasi ? (
                  <p className="whitespace-pre-line px-5 py-5 text-justify font-heading text-sm font-medium leading-[20px] text-ink">
                    {narasi.teks_narasi}
                  </p>
                ) : narasiQuery.isPending ? (
                  <p className="px-5 py-5 text-sm font-medium text-muted">…</p>
                ) : (
                  <div className="px-5 py-5 text-center">
                    <p className="font-heading text-sm font-medium text-muted">
                      {t('detail.narrationUnavailable')}
                    </p>
                    {narasiQuery.isError && (
                      <button
                        type="button"
                        onClick={() => void narasiQuery.refetch()}
                        className="mt-[10px] font-heading text-xs font-medium text-accent underline"
                      >
                        {t('common.retry')}
                      </button>
                    )}
                  </div>
                )
              )}

              {/* CTA: only the narration tab opens the walking route */}
              {tab === 'narration' && (
                <div className="flex flex-col items-center gap-[10px] px-[10px] pb-5 pt-[10px]">
                  <button
                    type="button"
                    onClick={openRoute}
                    className="flex items-center justify-center gap-[7.5px] rounded-xl bg-accent text-base font-medium text-on-primary"
                    style={{ width: 230, height: 42 }}
                  >
                    <Navigation size={20} aria-hidden="true" />
                    {t('map.startJourney')}
                  </button>
                  {!externalRoute && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-[5px] px-[10px] text-xs font-medium text-muted"
                    >
                      {t('detail.openMaps')}
                      <ExternalLink size={16} aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <BottomNav />
      {lightboxIndex !== null && (
        <ImageLightbox
          key={lightboxIndex}
          names={poi.galeri_urls}
          identifier={poi.identifier}
          initialIndex={lightboxIndex}
          title={siteName(poi, t)}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  )
}
