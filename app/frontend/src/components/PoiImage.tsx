import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import { useI18n } from '../i18n'
import { useImageDevState } from '../dev/imageState'
import { poiImageUrl, type PoiImageVariant } from '../utils/poiImage'
import { Sk } from './Skeleton'

type Props = {
  identifier: string
  /** Basename from `poi.galeri_urls` (e.g. `1-kota-lama-banyumas`). */
  basename?: string
  variant: PoiImageVariant
  alt?: string
  /** Sizing/rounding live on the wrapper; the image always fills it. */
  className?: string
  loading?: 'eager' | 'lazy'
  fetchPriority?: 'high' | 'auto' | 'low'
  iconSize?: number
  /** Background under the image; pass a dark fill where the overlay is a scrim. */
  fill?: string
  /** Colour of the broken-image mark; lighten it on a dark fill. */
  iconTone?: string
  /** How the photo fills its box; the lightbox lets the whole frame show. */
  fit?: 'cover' | 'contain'
  ariaHidden?: boolean
  onError?: () => void
}

type Status = 'loading' | 'loaded' | 'error'

// Tailwind needs the complete class names in source, not `object-${fit}`.
const FIT = { cover: 'object-cover', contain: 'object-contain' }

// Skeleton while downloading, a broken-image mark when the file is missing or
// fails. The four variants come from the basename + folder convention.
export function PoiImage({
  identifier,
  basename = '',
  variant,
  alt = '',
  className = '',
  loading = 'lazy',
  fetchPriority,
  iconSize = 24,
  fill = 'bg-surface-raised',
  iconTone = 'text-muted',
  fit = 'cover',
  ariaHidden,
  onError,
}: Props) {
  const { t } = useI18n()
  const [status, setStatus] = useState<Status>('loading')
  const forced = useImageDevState()

  const src = poiImageUrl(identifier, basename, variant)
  const state: Status = !src ? 'error' : forced ? (forced === 'image-error' ? 'error' : 'loading') : status

  return (
    <div
      aria-hidden={ariaHidden || undefined}
      data-testid="poi-image"
      data-state={state}
      className={`overflow-hidden ${fill} ${className}`}
    >
      {/* The caller owns the outer positioning/sizing; this inner box is the
          containing block for the image and its placeholders. */}
      <div className="relative h-full w-full">
        {src && (
          <img
            src={src}
            alt={alt}
            loading={loading}
            fetchPriority={fetchPriority}
            decoding="async"
            ref={(element) => {
              // Cached images can finish before React attaches onLoad.
              if (element?.complete && element.naturalWidth > 0) setStatus('loaded')
            }}
            onLoad={() => setStatus('loaded')}
            onError={() => {
              setStatus('error')
              onError?.()
            }}
            aria-hidden={state === 'error' || undefined}
            className={`absolute inset-0 h-full w-full ${FIT[fit]} transition-opacity duration-200 ${
              state === 'loaded' ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
        {state === 'loading' && <Sk className="absolute inset-0 h-full w-full" />}
        {state === 'error' && (
          <div
            role="img"
            aria-label={t('common.imageUnavailable')}
            className={`absolute inset-0 flex items-center justify-center ${iconTone}`}
          >
            <ImageOff size={iconSize} aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  )
}
