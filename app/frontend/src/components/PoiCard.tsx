import { Link } from 'react-router-dom'
import type { POI } from '../api/types'
import { formatDistance } from '../utils/distance'

export function PoiCard({ poi, distance }: { poi: POI; distance?: number }) {
  return (
    <Link
      to={`/poi/${poi.identifier}`}
      className="flex gap-3 rounded-card border border-line bg-surface p-3"
    >
      <div className="h-16 w-16 shrink-0 rounded-control bg-accent-soft" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{poi.kategori.nama}</p>
        <p className="truncate font-heading text-sm font-semibold">{poi.nama}</p>
        {distance !== undefined && (
          <p className="text-xs text-muted">{formatDistance(distance)}</p>
        )}
      </div>
    </Link>
  )
}
