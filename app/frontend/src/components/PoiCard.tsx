import { Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { POI } from '../api/types'
import { formatDistance } from '../utils/distance'

export function PoiCard({ poi, distance, likes }: { poi: POI; distance?: number; likes?: number }) {
  return (
    <Link
      to={`/poi/${poi.identifier}`}
      className="flex gap-3 rounded-card border border-line bg-surface p-3"
    >
      <div className="h-16 w-16 shrink-0 rounded-control bg-accent-soft" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{poi.kategori.nama}</p>
        <p className="truncate font-heading text-sm font-semibold">{poi.nama}</p>
        <div className="flex items-center gap-3">
          {distance !== undefined && (
            <span className="text-xs text-muted">{formatDistance(distance)}</span>
          )}
          {likes !== undefined && (
            <span className="flex items-center gap-1 text-xs text-muted" aria-label={`${likes} like`}>
              <Heart size={12} aria-hidden="true" />
              {likes}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
