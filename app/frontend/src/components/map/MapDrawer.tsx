import { useEffect, useRef, useState } from 'react'
import { Navigation, Pause, Play, RouteArrowRight, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useNarasi } from '../../api/hooks'
import type { POI } from '../../api/types'
import { useI18n } from '../../i18n'
import { formatDistance } from '../../utils/distance'

const SWIPE_CLOSE_PX = 80

type Props = {
  poi: POI
  distanceM?: number
  mode: 'full' | 'peek'
  closing?: boolean
  journeyDisabled?: boolean
  onExpand: () => void
  onClose: () => void
  onClosed: () => void
  onStartJourney: () => void
}

export function MapDrawer({
  poi,
  distanceM,
  mode,
  closing = false,
  journeyDisabled = false,
  onExpand,
  onClose,
  onClosed,
  onStartJourney,
}: Props) {
  const { t, lang } = useI18n()
  const { data: narasi } = useNarasi(poi.identifier, lang)
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const dragStart = useRef<number | null>(null)
  const [settledDrag, setSettledDrag] = useState(false)
  const [dy, setDy] = useState(0)

  // Sheet exit is a 200ms CSS animation; a timer unmounts it even when
  // animationend never fires (jsdom, reduced-motion, background tabs).
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(onClosed, 200)
    return () => clearTimeout(timer)
  }, [closing, onClosed])

  // Never leave narration playing behind a hidden or shrunken sheet.
  useEffect(() => {
    audio.current?.pause()
  }, [mode])

  useEffect(() => {
    const element = audio.current
    return () => {
      element?.pause()
    }
  }, [])

  const tie = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    dragStart.current = event.clientY
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const drag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return
    setDy(Math.max(0, event.clientY - dragStart.current))
  }

  const release = () => {
    const distance = dy
    dragStart.current = null
    setDy(0)
    if (distance > SWIPE_CLOSE_PX) {
      onClose()
      return
    }
    setSettledDrag(distance > 4)
  }

  const toggleAudio = () => {
    const element = audio.current
    if (!element) return
    if (element.paused) {
      const result = element.play()
      if (result && typeof result.catch === 'function') result.catch(() => {})
    } else {
      element.pause()
    }
  }

  const full = mode === 'full'
  const titleId = `map-sheet-${poi.identifier}`

  return (
    <div
      role="dialog"
      aria-labelledby={titleId}
      data-mode={mode}
      className={`absolute inset-x-0 bottom-0 z-30 flex touch-none flex-col gap-[10px] overflow-hidden rounded-t-[24px] border border-line bg-surface px-[15px] pb-[10px] pt-[10px] ${
        closing ? 'animate-sheet-out' : 'animate-sheet-in'
      } ${full ? '' : 'h-[90px]'}`}
      style={
        dy || settledDrag
          ? { transform: dy ? `translateY(${dy}px)` : undefined, animation: 'none' }
          : undefined
      }
      onPointerDown={tie}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={() => {
        if (settledDrag) {
          setSettledDrag(false)
          return
        }
        if (!full) onExpand()
      }}
    >
      <div className="mx-auto h-[3px] w-[50px] shrink-0 rounded-pill bg-muted/50" aria-hidden="true" />

      {full && (
        <div className="relative h-[250px] w-full shrink-0 overflow-hidden rounded-[14px]">
          {poi.galeri_urls[0] && !imageFailed ? (
            <img
              src={poi.galeri_urls[0]}
              alt=""
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-danger" aria-hidden="true" />
          )}
        </div>
      )}

      <div className="flex min-w-0 items-center justify-between gap-[10px]">
        <div className="min-w-0 flex-1">
          {full && (
            <p className="font-heading text-xs font-medium text-muted">{poi.kategori.nama}</p>
          )}
          <h2 id={titleId} className="truncate font-heading text-[20px] font-medium text-ink">
            {poi.nama}
          </h2>
        </div>
        {full && (
          <button
            type="button"
            aria-label={playing ? t('map.pauseAudio') : t('map.playAudio')}
            onClick={toggleAudio}
            className="flex h-[45px] w-[45px] shrink-0 items-center justify-center rounded-pill border border-line bg-accent"
          >
            {playing ? (
              <Pause size={24} className="text-ink" aria-hidden="true" />
            ) : (
              <Play size={24} className="text-ink" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="flex items-center gap-[5px] font-heading text-xs font-medium text-muted">
        <span className="flex items-center gap-[5px]">
          <RouteArrowRight size={16} aria-hidden="true" />
          {distanceM !== undefined ? formatDistance(distanceM) : '- km'}
        </span>
        <span className="flex items-center gap-[5px]">
          <Timer size={16} aria-hidden="true" />
          {distanceM !== undefined ? `${Math.max(1, Math.round(distanceM / 1.25 / 60))} m` : '- m'}
        </span>
      </div>

      {full && narasi?.teks_narasi && (
        <p className="line-clamp-6 font-heading text-xs font-medium leading-[14px] text-ink">
          {narasi.teks_narasi}
        </p>
      )}

      {full && (
        <div className="flex items-center gap-[10px] pb-[5px]">
          <button
            type="button"
            onClick={onStartJourney}
            disabled={journeyDisabled}
            className="flex h-[35px] items-center gap-[7px] rounded-control border border-line bg-accent-soft px-[10px] font-heading text-sm font-medium text-ink disabled:opacity-50"
          >
            <Navigation size={20} aria-hidden="true" />
            {t('map.startJourney')}
          </button>
          <Link
            to={`/poi/${poi.identifier}`}
            className="flex h-[35px] items-center rounded-control border border-line bg-surface-raised px-[10px] font-heading text-sm font-medium text-ink"
          >
            {t('map.detail')}
          </Link>
        </div>
      )}

      <audio
        ref={audio}
        src={narasi?.audio_url}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
    </div>
  )
}
