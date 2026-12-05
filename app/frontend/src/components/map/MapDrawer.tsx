import { useEffect, useRef, useState } from 'react'
import { Navigation, RouteArrowRight, ThumbsUp, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useNarasi } from '../../api/hooks'
import type { POI } from '../../api/types'
import { AudioButton } from '../AudioButton'
import { useI18n } from '../../i18n'
import { formatDistance, walkMinutes } from '../../utils/distance'
import { kategoriName } from '../../utils/kategori'
import { siteName } from '../../utils/siteName'

const SWIPE_CLOSE_PX = 80

export type RouteStatus = 'idle' | 'loading' | 'error' | 'ready'

type Props = {
  poi: POI
  distanceM?: number
  durationS?: number
  estimate?: boolean
  closing?: boolean
  navigating?: boolean
  changeDestination?: boolean
  journeyDisabled?: boolean
  routeStatus?: RouteStatus
  recommended?: boolean
  onHeight?: (height: number) => void
  onClose: () => void
  onClosed: () => void
  onStartJourney: () => void
}

export function MapDrawer({
  poi,
  distanceM,
  durationS,
  estimate = false,
  closing = false,
  navigating = false,
  changeDestination = false,
  journeyDisabled = false,
  routeStatus = 'idle',
  recommended = false,
  onHeight,
  onClose,
  onClosed,
  onStartJourney,
}: Props) {
  const { t, lang } = useI18n()
  const { data: narasi } = useNarasi(poi.identifier, lang)
  const audio = useRef<HTMLAudioElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const [contentHeight, setContentHeight] = useState<number>()
  const [playing, setPlaying] = useState(false)
  const [audioFailedSrc, setAudioFailedSrc] = useState('')
  const [imageFailed, setImageFailed] = useState(false)
  const dragStart = useRef<number | null>(null)
  const dragged = useRef(0)
  const [settledDrag, setSettledDrag] = useState(false)
  const [dy, setDy] = useState(0)

  useEffect(() => {
    const node = content.current
    if (!node) return
    const report = () => {
      const height = node.offsetHeight
      setContentHeight(height)
      onHeight?.(height)
    }
    report()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(report)
    observer.observe(node)
    return () => observer.disconnect()
  }, [onHeight])

  // Sheet exit is a 200ms CSS animation; a timer unmounts it even when
  // animationend never fires (jsdom, reduced-motion, background tabs).
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(onClosed, 200)
    return () => clearTimeout(timer)
  }, [closing, onClosed])

  useEffect(() => {
    const element = audio.current
    return () => {
      element?.pause()
    }
  }, [])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    // preventScroll: the sheet starts translated below; without it the browser
    // scrolls the overflow-hidden map area to reveal the focused dialog.
    dialog.current?.focus({ preventScroll: true })
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])

  const trapFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab' || !dialog.current) return
    const focusable = Array.from(
      dialog.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    )
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const tie = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    // Keep taps on controls working; drags start anywhere else in the sheet.
    if ((event.target as HTMLElement).closest('a, button, input, select, textarea, audio, [role="button"]')) return
    dragStart.current = event.clientY
    dragged.current = 0
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const drag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return
    dragged.current = Math.max(0, event.clientY - dragStart.current)
    setDy(dragged.current)
  }

  const release = () => {
    const distance = dragged.current
    dragStart.current = null
    dragged.current = 0
    setDy(0)
    if (distance > SWIPE_CLOSE_PX) {
      onClose()
      return
    }
    setSettledDrag(distance > 4)
  }

  // Remembering which URL failed means a language switch starts clean without
  // an effect that resets state.
  const audioUnavailable = !narasi?.audio_url || audioFailedSrc === narasi.audio_url

  const toggleAudio = () => {
    if (audioUnavailable) return
    const element = audio.current
    if (!element) return
    if (element.paused) {
      const result = element.play()
      if (result && typeof result.catch === 'function') result.catch(() => setAudioFailedSrc(narasi?.audio_url || ''))
    } else {
      element.pause()
    }
  }

  const titleId = `map-sheet-${poi.identifier}`

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={trapFocus}
      onPointerDown={tie}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={release}
      className={`absolute inset-x-0 bottom-0 z-30 touch-none overflow-hidden rounded-t-[24px] border border-line bg-surface ${
        closing ? 'animate-sheet-out' : 'animate-sheet-in'
      }`}
      style={{
        height: contentHeight,
        transform: dy ? `translateY(${dy}px)` : undefined,
        animation: dy || settledDrag ? 'none' : undefined,
      }}
      onClick={() => {
        if (settledDrag) setSettledDrag(false)
      }}
    >
      <div
        ref={content}
        className="flex flex-col gap-[10px] px-[15px] pb-[10px] pt-[4px]"
      >
        <div
          data-testid="sheet-handle"
          className="mx-auto flex h-[12px] w-[80px] shrink-0 items-center justify-center"
        >
          <div className="h-[3px] w-[50px] rounded-pill bg-muted/50" aria-hidden="true" />
        </div>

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

        <div className="flex items-center gap-[15px]">
          <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
            <p className="font-heading text-xs font-medium text-muted">{kategoriName(poi.kategori.nama, t)}</p>
            <h2 id={titleId} className="truncate font-heading text-[18px] font-medium text-ink">
              {siteName(poi, t)}
            </h2>
            <div className="flex flex-wrap items-center gap-x-[5px] gap-y-[2px] font-heading text-xs font-medium text-muted">
              <span
                className="flex shrink-0 items-center gap-[5px] whitespace-nowrap"
                title={estimate ? t('home.walkEstimate') : undefined}
              >
                <RouteArrowRight size={16} aria-hidden="true" />
                {distanceM !== undefined
                  ? `${estimate ? '≈' : ''}${formatDistance(distanceM)}`
                  : '- km'}
              </span>
              <span
                className="flex shrink-0 items-center gap-[5px] whitespace-nowrap"
                title={estimate ? t('home.walkEstimate') : undefined}
              >
                <Timer size={16} aria-hidden="true" />
                {durationS !== undefined
                  ? `${estimate ? '≈' : ''}${t('map.minutes', { n: walkMinutes(durationS) })}`
                  : t('map.minutes', { n: '-' })}
              </span>
            </div>
          </div>
          <AudioButton
            playing={playing}
            unavailable={audioUnavailable}
            size={45}
            iconSize={24}
            onClick={toggleAudio}
          />
        </div>

        {narasi?.teks_narasi && (
          <p className="line-clamp-6 text-justify font-heading text-xs font-medium leading-[14px] text-ink">
            {narasi.teks_narasi}
          </p>
        )}

        {routeStatus === 'loading' && (
          <p className="font-heading text-xs font-medium text-muted">{t('map.routeSearching')}</p>
        )}
        {routeStatus === 'error' && (
          <p className="font-heading text-xs font-medium text-muted">{t('map.routeUnavailable')}</p>
        )}

        <div className="flex items-center gap-[10px] py-[5px]">
          {!navigating && (
            <button
              type="button"
              onClick={onStartJourney}
              disabled={journeyDisabled || routeStatus === 'loading'}
              className="flex h-[40px] items-center gap-[7px] rounded-control border border-line bg-accent-soft px-[10px] font-heading text-sm font-medium text-ink disabled:opacity-50"
            >
              <Navigation size={20} aria-hidden="true" />
              {changeDestination ? t('map.changeDestination') : t('map.startJourney')}
            </button>
          )}
          <Link
            to={`/poi/${poi.identifier}`}
            className="flex h-[40px] items-center rounded-control border border-line bg-surface-raised px-[10px] font-heading text-sm font-medium text-ink"
          >
            {t('map.detail')}
          </Link>
          {recommended && (
            <span className="ml-auto flex shrink-0 items-center gap-[5px] font-heading text-xs font-medium text-ink">
              <ThumbsUp size={16} aria-hidden="true" />
              {t('home.recommendedShort')}
            </span>
          )}
        </div>

        <audio
          ref={audio}
          src={narasi?.audio_url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setAudioFailedSrc(narasi?.audio_url || '')}
        />
      </div>
    </div>
  )
}
