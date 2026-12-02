import { useEffect } from 'react'
import { X } from 'lucide-react'
import type { POI } from '../../api/types'
import { useI18n } from '../../i18n'
import { formatDistance } from '../../utils/distance'

const EXIT_MS = 160

type Props = {
  poi: POI
  distanceM?: number
  durationS?: number
  closing?: boolean
  onReopen: () => void
  onClose: () => void
  onClosed: () => void
}

export function SingleRouteBar({
  poi,
  distanceM,
  durationS,
  closing = false,
  onReopen,
  onClose,
  onClosed,
}: Props) {
  const { t } = useI18n()

  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(onClosed, EXIT_MS)
    return () => clearTimeout(timer)
  }, [closing, onClosed])

  return (
    <div
      role="group"
      aria-label={poi.nama}
      className={`absolute inset-x-[15px] bottom-[15px] z-20 flex h-[109px] items-center gap-[10px] rounded-[34px] border border-line bg-surface px-[15px] py-[10px] ${
        closing ? 'animate-bar-out' : 'animate-bar-in'
      }`}
    >
      <button
        type="button"
        onClick={onReopen}
        className="flex min-w-0 flex-1 flex-col items-start gap-[10px] text-left"
      >
        <span className="font-heading text-xs font-medium text-muted">
          {distanceM !== undefined ? formatDistance(distanceM) : '- km'} ·{' '}
          {Math.max(1, Math.round((durationS || 0) / 60))} min
        </span>
        <span className="w-full truncate font-heading text-base font-semibold text-ink">
          {poi.nama}
        </span>
        <span className="font-heading text-xs font-medium text-muted">{poi.kategori.nama}</span>
      </button>
      <button
        type="button"
        aria-label={t('map.closeRoute')}
        onClick={onClose}
        className="shrink-0 text-ink"
      >
        <X size={24} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
