import { useState } from 'react'
import { RouteArrowRight, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { POI } from '../api/types'
import { useI18n } from '../i18n'
import { formatDistance, walkMinutes } from '../utils/distance'
import { kategoriName } from '../utils/kategori'
import { siteName } from '../utils/siteName'

type Props = {
  poi: POI
  distanceM?: number
  durationS?: number
  estimate?: boolean
}

export function PoiCard({ poi, distanceM, durationS, estimate = false }: Props) {
  const { t } = useI18n()
  const [imageFailed, setImageFailed] = useState(false)
  const title = estimate ? t('home.walkEstimate') : undefined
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
        <p className="truncate font-heading text-base font-medium text-ink">{siteName(poi, t)}</p>
        <p className="font-heading text-sm font-medium text-muted">{kategoriName(poi.kategori.nama, t)}</p>
        <div className="flex items-center gap-[5px] font-heading text-xs font-medium text-muted">
          <span
            className="flex shrink-0 items-center gap-[5px] whitespace-nowrap"
            title={title}
          >
            <RouteArrowRight size={16} aria-hidden="true" />
            {distanceM !== undefined ? `${estimate ? '≈' : ''}${formatDistance(distanceM)}` : '- km'}
          </span>
          <span
            className="flex shrink-0 items-center gap-[5px] whitespace-nowrap"
            title={title}
          >
            <Timer size={16} aria-hidden="true" />
            {durationS !== undefined
              ? `${estimate ? '≈' : ''}${t('map.minutes', { n: walkMinutes(durationS) })}`
              : t('map.minutes', { n: '-' })}
          </span>
        </div>
      </div>
    </Link>
  )
}
