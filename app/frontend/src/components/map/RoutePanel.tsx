import { Check, ChevronDown, ChevronUp, RouteArrowRight, Timer, X } from 'lucide-react'
import type { POI } from '../../api/types'
import { formatDistance } from '../../utils/distance'
import { useI18n } from '../../i18n'
import type { RouteStatus } from './MapDrawer'

type Props = {
  stops: POI[]
  visited: string[]
  distanceM?: number
  durationS?: number
  status: RouteStatus
  expanded: boolean
  nextStop?: POI
  onToggle: () => void
  onClose: () => void
  onFocusStop: (identifier: string) => void
}

export function RoutePanel({
  stops,
  visited,
  distanceM,
  durationS,
  status,
  expanded,
  nextStop,
  onToggle,
  onClose,
  onFocusStop,
}: Props) {
  const { t } = useI18n()
  const visitedCount = stops.filter((stop) => visited.includes(stop.identifier)).length
  const finished = stops.length > 0 && visitedCount === stops.length

  return (
    <div className="absolute inset-x-[15px] bottom-[15px] z-20 overflow-hidden rounded-card border border-line bg-surface">
      {expanded && !finished && (
        <ul className="max-h-[45vh] overflow-y-auto overscroll-contain">
          {stops.map((stop, index) => {
            const done = visited.includes(stop.identifier)
            const next = nextStop?.identifier === stop.identifier
            return (
              <li key={stop.identifier}>
                <button
                  type="button"
                  onClick={() => onFocusStop(stop.identifier)}
                  aria-current={next ? 'step' : undefined}
                  className={`flex w-full items-center gap-[10px] border-b border-line px-[15px] py-[10px] text-left ${
                    done ? 'text-muted' : 'text-ink'
                  } ${next ? 'bg-accent-soft/40' : ''}`}
                >
                  <span
                    className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-pill border border-line font-heading text-xs font-medium ${
                      done ? 'bg-surface-raised text-muted' : 'bg-accent-soft text-ink'
                    }`}
                    aria-hidden="true"
                  >
                    {done ? <Check size={12} /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-heading text-sm font-medium">
                    {stop.nama}
                  </span>
                  {next && (
                    <span className="shrink-0 font-heading text-xs font-medium text-muted">
                      {t('map.nextStop')}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex items-center gap-[10px] p-[10px]">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-[10px] text-left"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate font-heading text-xs font-medium text-muted">
              {finished
                ? t('map.routeFinished')
                : t('map.routeStops', { n: stops.length })}
            </p>
            <p className="truncate font-heading text-sm font-semibold text-ink">
              {finished
                ? t('map.routeFinishedHint')
                : status === 'loading'
                  ? t('map.routeSearching')
                  : status === 'error'
                    ? t('map.routeUnavailable')
                    : nextStop?.nama}
            </p>
            {!finished && distanceM !== undefined && (
              <div className="mt-[5px] flex items-center gap-[10px] font-heading text-xs font-medium text-muted">
                <span className="flex items-center gap-[5px]">
                  <RouteArrowRight size={16} aria-hidden="true" />
                  {formatDistance(distanceM)}
                </span>
                <span className="flex items-center gap-[5px]">
                  <Timer size={16} aria-hidden="true" />
                  {Math.round((durationS || 0) / 60)} min
                </span>
              </div>
            )}
          </div>
          <span className="shrink-0 rounded-pill border border-line bg-surface-raised px-[10px] py-[2px] font-heading text-xs font-medium text-ink">
            {visitedCount}/{stops.length}
          </span>
          {expanded ? (
            <ChevronDown size={20} className="shrink-0 text-muted" aria-hidden="true" />
          ) : (
            <ChevronUp size={20} className="shrink-0 text-muted" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          aria-label={t('map.closeRoute')}
          onClick={onClose}
          className="shrink-0 text-ink"
        >
          <X size={20} strokeWidth={1.67} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
