import { useRef, useState, type ComponentType } from 'react'
import { ArrowLeft, Heart, Image as ImageIcon, List, MapPin } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLike, useNarasi, usePOIDetail, useWalkMatrix } from '../api/hooks'
import { useGeolocation } from '../hooks/useGeolocation'
import { useRoutePreference } from '../hooks/useRoutePreference'
import { BottomNav } from '../components/BottomNav'
import { LANGUAGES, useI18n, type Lang } from '../i18n'
import { distanceMeters, formatDistance, WALKING_MPS, walkMinutes } from '../utils/distance'
import { markVisited } from '../utils/visits'

type Tab = 'narration' | 'gallery' | 'other'

const tabs: { key: Tab; icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' }>; labelKey: string }[] = [
  { key: 'narration', icon: MapPin, labelKey: 'detail.narration' },
  { key: 'gallery', icon: ImageIcon, labelKey: 'detail.gallery' },
  { key: 'other', icon: List, labelKey: 'detail.other' },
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

        <div
          className="flex items-center gap-[5px] rounded-full bg-surface-raised pl-[15px] pr-[10px]"
          style={{ height: 30, paddingTop: 5, paddingBottom: 5 }}
        >
          {LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => onLangChange?.(item.code)}
              className={`flex h-[20px] items-center rounded-full px-[3px] ${
                item.code === lang ? 'bg-accent-soft' : ''
              }`}
              aria-label={item.label}
            >
              <img src={item.flag} alt="" className="h-3 w-4" />
            </button>
          ))}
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
  const [heroFailed, setHeroFailed] = useState(false)
  const { data: poiQuery, isLoading, isError } = usePOIDetail(identifier)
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
  const externalRoute = routeApp === 'external' || Boolean(geo.error)
  const openRoute = () => {
    if (!poi) return
    if (externalRoute) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${poi.latitude},${poi.longitude}&travelmode=walking`
      window.open(url, '_blank', 'noopener')
      return
    }
    navigate(`/map?poi=${encodeURIComponent(poi.identifier)}`)
  }

  if (poi) markVisited(poi.identifier)

  if (isLoading) return <div className="p-6 text-sm text-muted">{t('common.loading')}</div>
  if (isError || !poi) return <div className="p-6 text-sm text-danger">{t('common.notFound')}</div>

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#F5F7F6]">
      <div className="mx-auto flex min-h-0 w-full max-w-[800px] flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-none">
        {/* Carousel 402x300 */}
        <div className="relative shrink-0 overflow-hidden bg-[#3F51B5]" style={{ height: 300, borderRadius: '0 0 32px 32px' }}>
          {poi.galeri_urls[0] && !heroFailed && (
            <img
              src={poi.galeri_urls[0]}
              alt={`${poi.nama} utama`}
              onError={() => setHeroFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="relative z-10 flex items-center justify-between px-[15px]" style={{ height: 68 }}>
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
            <div className="flex items-center gap-3">
              <span className="h-[7px] w-[7px] rounded-full bg-[#D8DFDC]/50" />
              <span className="h-[7px] w-[7px] rounded-full bg-white/75" />
              <span className="h-[7px] w-[7px] rounded-full bg-[#D8DFDC]/50" />
            </div>
            <button
              type="button"
              onClick={() => like.mutate({ identifier: poi.identifier, liked: !poi.liked_by_me })}
              className="flex items-center justify-center rounded-full bg-white/50"
              style={{ width: 38, height: 38 }}
              aria-pressed={poi.liked_by_me}
              aria-label={t('common.like')}
              disabled={like.isPending}
            >
              <Heart size={24} aria-hidden="true" fill={poi.liked_by_me ? '#14201C' : 'none'} />
            </button>
          </div>

          <div className="absolute inset-x-0 bottom-0" style={{ height: 137, background: 'rgba(239,237,233,0.25)' }}>
            <div className="px-5 pt-5">
              <p className="text-sm font-medium text-ink">{poi.kategori.nama}</p>
              <h1 className="mt-[3px] font-heading text-lg font-medium leading-[22px] text-ink">{poi.nama}</h1>
              {walk.distanceM !== undefined && walk.durationS !== undefined && (
                <div
                  className="mt-1 flex gap-3 text-xs font-medium text-ink"
                  title={walk.estimate ? t('home.walkEstimate') : undefined}
                >
                  <span>
                    {walk.estimate ? '≈' : ''}
                    {formatDistance(walk.distanceM)}
                  </span>
                  <span>
                    {walk.estimate ? '≈' : ''}
                    {t('map.minutes', { n: walkMinutes(walk.durationS) })}
                  </span>
                </div>
              )}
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
          <div className="overflow-y-auto px-5 py-5" style={{ height: 295 }}>
            {tab === 'gallery' ? (
              poi.galeri_urls.length ? (
                <div className="grid grid-cols-2 gap-2">
                  {poi.galeri_urls.map((url, index) => (
                    <img
                      key={`${url}-${index}`}
                      src={url}
                      alt={`${poi.nama} ${index + 1}`}
                      loading="lazy"
                      className="aspect-square w-full rounded-[12px] object-cover"
                    />
                  ))}
                </div>
              ) : (
                <p className="font-heading text-sm font-medium leading-6 text-ink">
                  {t('detail.noGallery')}
                </p>
              )
            ) : (
              <p className="whitespace-pre-line font-heading text-sm font-medium leading-6 text-ink">
                {tab === 'narration'
                  ? narasi?.teks_narasi || '…'
                  : Object.values(poi.metadata || {}).map(String).join(' · ')}
              </p>
            )}
          </div>
        </div>

        {/* CTA 250x88 */}
        <div className="mx-auto flex shrink-0 flex-col items-center justify-center gap-[10px] p-[10px]" style={{ width: 250, height: 88 }}>
          <button
            type="button"
            onClick={openRoute}
            className="flex items-center justify-center rounded-xl bg-accent text-sm font-semibold text-surface"
            style={{ width: 230, height: 42 }}
          >
            {externalRoute ? t('about.routeExternal') : t('detail.route')}
          </button>
        </div>
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
