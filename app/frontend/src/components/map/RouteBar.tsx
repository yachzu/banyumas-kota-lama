import { useEffect } from 'react'
import { Check, ChevronDown, ChevronUp, MapPin, RouteArrowRight, Timer, X } from 'lucide-react'
import type { POI } from '../../api/types'
import { useI18n } from '../../i18n'
import { distanceMeters, formatDistance } from '../../utils/distance'

const EXIT_MS = 160

type Props = {
  poi: POI
  stops?: POI[]
  visited?: string[]
  user?: { lat: number; lng: number }
  distanceM?: number
  durationS?: number
  expanded?: boolean
  finished?: boolean
  closing?: boolean
  onToggleList?: () => void
  onFocusStop?: (identifier: string) => void
  onReopen?: () => void
  onClose: () => void
  onClosed: () => void
}

export function RouteBar({
  poi,
  stops,
  visited = [],
  user,
  distanceM,
  durationS,
  expanded = false,
  finished = false,
  closing = false,
  onToggleList,
  onFocusStop,
  onReopen,
  onClose,
  onClosed,
}: Props) {
  const { t } = useI18n()
  const multiple = Boolean(stops && stops.length > 1)
  const visitedCount = stops ? stops.filter((stop) => visited.includes(stop.identifier)).length : 0

  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(onClosed, EXIT_MS)
    return () => clearTimeout(timer)
  }, [closing, onClosed])

  const meta = (
    <span className="flex items-center gap-[10px] font-heading text-xs font-medium text-muted">
      <span className="flex items-center gap-[5px]">
        <RouteArrowRight size={16} aria-hidden="true" />
        {distanceM !== undefined ? formatDistance(distanceM) : '- km'}
      </span>
      <span className="flex items-center gap-[5px]">
        <Timer size={16} aria-hidden="true" />
        {Math.max(1, Math.round((durationS || 0) / 60))} m
      </span>
      {multiple && (
        <span className="flex items-center gap-[5px]">
          <MapPin size={16} aria-hidden="true" />
          {stops?.length} {t('spot.count')}
        </span>
      )}
    </span>
  )

  return (
    <div
      role="group"
      aria-label={poi.nama}
      className={`absolute inset-x-[15px] bottom-[15px] z-20 overflow-hidden rounded-[34px] border border-line bg-surface ${
        closing ? 'animate-bar-out' : 'animate-bar-in'
      }`}
    >
      {multiple && expanded && (
        <ul className="max-h-[45vh] overflow-y-auto overscroll-contain">
          {stops?.map((stop, index) => {
            const done = visited.includes(stop.identifier)
            const next = !finished && stop.identifier === poi.identifier
            return (
              <li key={stop.identifier}>
                <button
                  type="button"
                  onClick={() => onFocusStop?.(stop.identifier)}
                  aria-current={next ? 'step' : undefined}
                  className={`flex w-full items-center gap-[10px] border-b border-line px-[20px] py-[10px] text-left ${
                    done ? 'text-muted' : 'text-ink'
                  }`}
                >
                  <span
                    className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-pill border border-line font-heading text-xs font-medium ${
                      done ? 'bg-surface-raised text-muted' : 'bg-accent-soft text-ink'
                    }`}
                    aria-hidden="true"
                  >
                    {done ? <Check size={14} strokeWidth={3} /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-heading text-sm font-medium">
                    {stop.nama}
                  </span>
                  {next && (
                    <span className="shrink-0 font-heading text-xs font-medium text-muted">
                      {t('map.nextStop')}
                    </span>
                  )}
                  <span className="shrink-0 font-heading text-xs font-medium text-muted">
                    {user ? formatDistance(distanceMeters(user.lat, user.lng, stop.latitude, stop.longitude)) : '- km'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex items-center gap-[10px] p-[20px]">
        <button
          type="button"
          onClick={() => (multiple ? onFocusStop?.(poi.identifier) : onReopen?.())}
          className="flex min-w-0 flex-1 flex-col items-start gap-[5px] text-left"
        >
          <span className="flex w-full items-center justify-between gap-[10px]">
            <span className="truncate font-heading text-xs font-medium text-muted">
              {poi.kategori.nama}
            </span>
            {finished && (
              <span className="shrink-0 rounded-pill border border-line bg-accent-soft px-[8px] py-[2px] font-heading text-xs font-medium text-ink">
                {t('map.routeFinished')}
              </span>
            )}
          </span>
          <span className="w-full truncate font-heading text-base font-semibold text-ink">
            {poi.nama}
          </span>
          {meta}
        </button>

        {multiple && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={t('map.routeList')}
            onClick={onToggleList}
            className="flex h-[28px] shrink-0 items-center gap-[5px] rounded-pill border border-line bg-accent-soft pl-[10px] pr-[5px]"
          >
            <span className="font-heading text-xs font-medium text-ink">
              {visitedCount}/{stops?.length}
            </span>
            {expanded ? (
              <ChevronUp size={16} className="text-muted" aria-hidden="true" />
            ) : (
              <ChevronDown size={16} className="text-muted" aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          aria-label={t('map.closeRoute')}
          onClick={onClose}
          className="shrink-0 text-muted"
        >
          <X size={24} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
