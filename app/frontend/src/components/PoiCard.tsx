import { useState } from 'react'
import { RouteArrowRight, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { POI } from '../api/types'
import { useI18n } from '../i18n'
import { formatDistance } from '../utils/distance'

export function PoiCard({ poi, distance }: { poi: POI; distance?: number }) {
  const { t } = useI18n()
  const [imageFailed, setImageFailed] = useState(false)
  return (
    <Link
      to={`/poi/${poi.identifier}`}
      className="flex h-[100px] gap-[14px] rounded-card border border-line bg-surface p-[10px]"
    >
      {poi.galeri_urls[0] && !imageFailed ? (
        <img
          src={poi.galeri_urls[0]}
          alt=""
          onError={() => setImageFailed(true)}
          className="h-[75px] w-[75px] rounded-[14px] object-cover"
        />
      ) : (
        <div className="h-[75px] w-[75px] shrink-0 rounded-[14px] bg-[#BB2222]" aria-hidden="true" />
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-[5px] py-[5px]">
        <p className="truncate font-heading text-base font-medium text-ink">{poi.nama}</p>
        <p className="font-heading text-sm font-medium text-muted">{poi.kategori.nama}</p>
        <div className="flex items-center gap-[5px] font-heading text-xs font-medium text-muted">
          <span className="flex items-center gap-[5px]">
            <RouteArrowRight size={16} aria-hidden="true" />
            {distance !== undefined ? formatDistance(distance) : '- km'}
          </span>
          <span className="flex items-center gap-[5px]" title={t('home.walkEstimate')}>
            <Timer size={16} aria-hidden="true" />
            {distance !== undefined ? `${Math.max(1, Math.round(distance / 1.25 / 60))} m` : '- m'}
          </span>
        </div>
      </div>
    </Link>
  )
}
