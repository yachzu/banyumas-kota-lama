import { useRef, useState, type ComponentType } from 'react'
import {
  ArrowLeft,
  ChevronDown,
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
import { useGeolocation } from '../hooks/useGeolocation'
import { useRoutePreference } from '../hooks/useRoutePreference'
import { BottomNav } from '../components/BottomNav'
import { LANGUAGES, useI18n, type Lang } from '../i18n'
import {
  distanceMeters,
  formatDistance,
  nearestPOIs,
  WALKING_MPS,
  walkMinutes,
} from '../utils/distance'
import { recommendedFromOrdered } from '../utils/home'
import { getVisited, markVisited } from '../utils/visits'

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
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)

  if (!src) return null
  const percent = duration ? (current / duration) * 100 : 0
  const active = LANGUAGES.find((item) => item.code === lang) ?? LANGUAGES[0]

  const seek = (seconds: number) => {
    if (audio.current) audio.current.currentTime += seconds
  }

  return (
    <div className="h-[100px] w-full max-w-[372px] rounded-[32px] bg-white px-[10px] pb-[10px] pt-5">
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
          className="h-[12px] flex-1 appearance-none bg-transparent accent-accent"
          aria-label={t('detail.audioProgress')}
          style={{
            background: `linear-gradient(to right, #CDB26A ${percent}%, #D8DFDC ${percent}%)`,
            height: 5,
            borderRadius: 99,
          }}
        />
        <span className="w-[35px] shrink-0 text-right text-xs font-medium text-ink">{formatTime(duration)}</span>
      </div>

      <div className="mt-[10px] flex h-11 items-center justify-between pl-[5px] pr-[10px]">
        <div className="flex items-center gap-[7.5px] rounded-[100px] border border-line bg-white p-[3px]">
          <button
            type="button"
            onClick={() => {
              const element = audio.current
              if (!element) return
              if (element.paused) void element.play()
              else element.pause()
            }}
            className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-accent-soft text-ink"
            aria-label={playing ? t('map.pauseAudio') : t('map.playAudio')}
          >
            {playing ? '❚❚' : '▶'}
          </button>
          <button type="button" onClick={() => seek(5)} className="w-[35px] text-center text-sm font-medium text-ink">
            +5s
          </button>
          <button type="button" onClick={() => seek(-5)} className="w-[35px] text-center text-sm font-medium text-ink">
            -5s
          </button>
        </div>

        <div className="relative flex h-[30px] w-[92px] items-center justify-center gap-[5px] rounded-full border border-line bg-surface-raised pl-[15px] pr-[10px]">
          <img src={active.flag} alt="" className="h-3 w-4 shrink-0" />
          <span className="text-xs font-medium text-ink">{active.code.toUpperCase()}</span>
          <ChevronDown size={14} aria-hidden="true" className="shrink-0" />
          <select
            value={lang}
            onChange={(event) => onLangChange?.(event.target.value as Lang)}
            aria-label={t('detail.audio')}
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <audio
        ref={audio}
        src={src}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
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
  const [failedUrls, setFailedUrls] = useState<string[]>([])
  const [slide, setSlide] = useState(0)
  // Snapshot before markVisited() so "Rec." matches the list the visitor saw.
  const [visited] = useState(getVisited)
  const { data: poiQuery, isLoading, isError } = usePOIDetail(identifier)
  const { data: listQuery } = usePOI()
  const { data: narasi } = useNarasi(identifier, lang)
  const like = useLike()
  const geo = useGeolocation()
  const { routeApp } = useRoutePreference()
  const origin =
    geo.lat !== undefined && geo.lng !== undefined
      ? { lat: geo.lat, lng: geo.lng }
      : undefined
  const walkQuery = useWalkMatrix(origin)

  const poi = poiQuery?.data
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
  const distanceText =
    walk.distanceM !== undefined
      ? `${walk.estimate ? '≈' : ''}${formatDistance(walk.distanceM)}`
      : undefined
  const durationText =
    walk.durationS !== undefined
      ? `${walk.estimate ? '≈' : ''}${t('map.minutes', { n: walkMinutes(walk.durationS) })}`
      : undefined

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

  if (poi) markVisited(poi.identifier)

  if (isLoading) return <div className="p-6 text-sm text-muted">{t('common.loading')}</div>
  if (isError || !poi) return <div className="p-6 text-sm text-danger">{t('common.notFound')}</div>

  const slides = poi.galeri_urls.filter((url) => !failedUrls.includes(url))
  const headerMeta: { key: string; icon: Icon; label: string }[] = []
  if (distanceText) headerMeta.push({ key: 'distance', icon: Route, label: distanceText })
  if (durationText) headerMeta.push({ key: 'duration', icon: Timer, label: durationText })
  headerMeta.push({ key: 'likes', icon: Heart, label: String(poi.like_count) })
  if (recommended.has(poi.identifier)) {
    headerMeta.push({ key: 'rec', icon: ThumbsUp, label: t('home.recommendedShort') })
  }

  const metadataRows: { label: string; value: string }[] = [
    { label: t('detail.meta.name'), value: poi.nama },
    { label: t('detail.meta.category'), value: poi.kategori.nama },
    {
      label: t('detail.meta.coordinate'),
      value: `${poi.latitude.toFixed(6)}, ${poi.longitude.toFixed(6)}`,
    },
  ]
  if (distanceText) metadataRows.push({ label: t('detail.meta.distance'), value: distanceText })
  if (durationText) metadataRows.push({ label: t('detail.meta.duration'), value: durationText })
  metadataRows.push({ label: t('detail.meta.likes'), value: String(poi.like_count) })
  for (const key of METADATA_KEYS) {
    const value = poi.metadata?.[key]
    if (typeof value === 'string' || typeof value === 'number') {
      metadataRows.push({ label: t(`detail.meta.${key}`), value: String(value) })
    }
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#F5F7F6]">
      <div className="mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-none">
        {/* Carousel 402x300 */}
        <div className="relative shrink-0 overflow-hidden bg-[#3F51B5]" style={{ height: 300, borderRadius: '0 0 32px 32px' }}>
          <div
            className="flex h-full snap-x snap-mandatory overflow-x-auto"
            onScroll={(event) => {
              const element = event.currentTarget
              setSlide(Math.round(element.scrollLeft / (element.clientWidth || 1)))
            }}
          >
            {slides.map((url, index) => (
              <img
                key={url}
                src={url}
                alt={index === 0 ? `${poi.nama} utama` : `${poi.nama} utama ${index + 1}`}
                onError={() => setFailedUrls((current) => [...current, url])}
                className="h-full w-full shrink-0 snap-center object-cover"
              />
            ))}
          </div>
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-[15px]" style={{ height: 68 }}>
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
            {slides.length > 0 && (
              <div className="flex min-w-0 flex-1 items-center justify-center gap-[5px]" aria-hidden="true">
                {slides.map((url, index) => (
                  <span
                    key={url}
                    data-testid="carousel-dot"
                    className={`h-[7px] w-[7px] rounded-full ${
                      index === slide ? 'bg-white/75' : 'bg-[#D8DFDC]/50'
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

          <div className="absolute inset-x-0 bottom-0" style={{ height: 137, background: 'rgba(239,237,233,0.25)' }}>
            <div className="flex h-full flex-col justify-end px-5 pb-5">
              <p className="text-sm font-medium text-ink">{poi.kategori.nama}</p>
              <h1 className="mt-[3px] line-clamp-2 font-heading text-lg font-medium leading-[22px] text-ink">{poi.nama}</h1>
              <div className="mt-1 flex items-center gap-[5px] text-xs font-medium text-ink">
                {headerMeta.map((item) => (
                  <span key={item.key} className="flex items-center gap-[5px]">
                    <item.icon size={16} aria-hidden="true" />
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Audio 402x100 */}
        <div className="flex shrink-0 justify-center px-[15px]" style={{ height: 100 }}>
          <AudioPlayer
            key={narasi?.audio_url || ''}
            src={narasi?.audio_url || ''}
            lang={lang}
            onLangChange={setLang}
          />
        </div>

        {/* Data situs 402x359 */}
        <div className="shrink-0 bg-white" style={{ height: 359, borderRadius: '32px 32px 0 0' }}>
          <div className="flex items-stretch" style={{ height: 45 }}>
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex flex-1 items-center justify-center ${
                  tab === item.key ? 'bg-accent-soft' : 'bg-transparent'
                }`}
                style={{ height: 44 }}
                aria-label={t(item.labelKey)}
              >
                <item.icon size={24} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="overflow-y-auto" style={{ height: 295 }}>
            {tab === 'gallery' ? (
              poi.galeri_urls.length ? (
                <div className="grid grid-cols-3 gap-[10px] px-5 py-5">
                  {poi.galeri_urls.map((url, index) => (
                    <img
                      key={`${url}-${index}`}
                      src={url}
                      alt={`${poi.nama} ${index + 1}`}
                      loading="lazy"
                      className="aspect-square w-full rounded-[14px] object-cover"
                    />
                  ))}
                </div>
              ) : (
                <p className="px-5 py-5 font-heading text-sm font-medium leading-6 text-ink">
                  {t('detail.noGallery')}
                </p>
              )
            ) : tab === 'other' ? (
              <div className="flex flex-col gap-[2px] bg-surface">
                {metadataRows.map((row) => (
                  <div key={row.label} className="flex h-[47px] items-center bg-white px-5">
                    <div className="flex w-[180px] items-center justify-between text-sm font-medium text-ink">
                      <span>{row.label}</span>
                      <span>:</span>
                    </div>
                    <div className="w-[180px] truncate text-right text-sm font-medium text-muted">
                      {row.value}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="whitespace-pre-line px-5 py-5 font-heading text-sm font-medium leading-6 text-ink">
                {narasi?.teks_narasi || '…'}
              </p>
            )}
          </div>
        </div>

        {/* CTA 250x88 */}
        <div className="mx-auto flex w-[250px] shrink-0 flex-col items-center justify-center gap-[10px] p-[10px]">
          <button
            type="button"
            onClick={openRoute}
            className="flex items-center justify-center gap-[7.5px] rounded-xl bg-accent text-base font-medium text-ink"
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
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
