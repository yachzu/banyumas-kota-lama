import { useEffect } from 'react'
import { Check, ChevronDown, RouteArrowRight, Timer, X } from 'lucide-react'
import type { POI } from '../../api/types'
import { useI18n } from '../../i18n'
import { distanceMeters, formatDistance, walkMinutes } from '../../utils/distance'
import { kategoriName } from '../../utils/kategori'
import { siteName } from '../../utils/siteName'

const EXIT_MS = 160

type Props = {
  poi: POI
  stops?: POI[]
  visited?: string[]
  user?: { lat: number; lng: number }
  stopDistances?: number[]
  distanceM?: number
  durationS?: number
  estimate?: boolean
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
  stopDistances,
  distanceM,
  durationS,
  estimate = false,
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

  const estimateTitle = estimate ? t('home.walkEstimate') : undefined
  const meta = (
    <span className="flex flex-wrap items-center gap-x-[10px] gap-y-[2px] font-heading text-xs font-medium text-muted">
      <span
        className="flex shrink-0 items-center gap-[5px] whitespace-nowrap"
        title={estimateTitle}
      >
        <RouteArrowRight size={16} aria-hidden="true" />
        {distanceM !== undefined
          ? `${estimate ? '≈' : ''}${formatDistance(distanceM)}`
          : '- km'}
      </span>
      <span
        className="flex shrink-0 items-center gap-[5px] whitespace-nowrap"
        title={estimateTitle}
      >
        <Timer size={16} aria-hidden="true" />
        {durationS !== undefined
          ? `${estimate ? '≈' : ''}${t('map.minutes', { n: walkMinutes(durationS) })}`
          : t('map.minutes', { n: '-' })}
      </span>
      {finished && (
        <span className="flex items-center gap-[5px]">
          <Check size={16} strokeWidth={2.5} aria-hidden="true" />
          {t('map.routeFinishedShort')}
        </span>
      )}
    </span>
  )

  return (
    <div
      role="group"
      aria-label={siteName(poi, t)}
      className={`absolute inset-x-[15px] bottom-[15px] z-20 overflow-hidden rounded-[34px] border border-line bg-surface ${
        closing ? 'animate-bar-out' : 'animate-bar-in'
      }`}
    >
      {multiple && (
        <div
          className="route-list"
          data-expanded={expanded}
          aria-hidden={!expanded}
        >
          <div className="route-list__inner">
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
                      tabIndex={expanded ? undefined : -1}
                      className={`flex w-full items-center gap-[10px] border-b border-line px-[20px] py-[10px] text-left ${
                        done ? 'text-muted' : 'text-ink'
                      }`}
                    >
                  <span
                    className={`flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-pill border border-line font-heading text-xs font-medium ${
                      done ? 'bg-surface-raised text-muted' : 'bg-accent-soft text-ink'
                    }`}
                    aria-hidden="true"
                  >
                    {done ? <Check size={16} strokeWidth={2.5} /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-heading text-sm font-medium">
                    {siteName(stop, t)}
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-heading text-xs font-medium text-muted">
                    {stopDistances?.[index] !== undefined
                      ? formatDistance(stopDistances[index])
                      : user
                        ? `≈${formatDistance(
                            distanceMeters(user.lat, user.lng, stop.latitude, stop.longitude),
                          )}`
                        : '- km'}
                  </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}

      <div className="flex items-center gap-[10px] p-[20px]">
        <button
          type="button"
          onClick={() => (multiple ? onFocusStop?.(poi.identifier) : onReopen?.())}
          className="flex min-w-0 flex-1 flex-col items-start gap-[5px] text-left"
        >
          <span className="font-heading text-xs font-medium text-muted">{kategoriName(poi.kategori.nama, t)}</span>
          <span className="w-full truncate font-heading text-base font-semibold text-ink">
            {siteName(poi, t)}
          </span>
          {meta}
        </button>

        {multiple && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={t('map.routeList')}
            onClick={onToggleList}
            className="flex h-[28px] shrink-0 items-center gap-[2.5px] rounded-pill border border-line bg-accent-soft pl-[10px] pr-[5px]"
          >
            <span className="font-heading text-xs font-medium text-ink">
              {visitedCount}/{stops?.length}
            </span>
            <ChevronDown
              size={16}
              className={`text-muted motion-safe:transition-transform motion-safe:duration-200 ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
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
