// One POI image name (the number-suffixed basename) maps to four web sizes.
// The folders mirror the content layout: small square card, 4:3 card/hero,
// square gallery grid, and the full frame for the zoom overlay.
export type PoiImageVariant = 'thumb' | 'cover' | 'hero' | 'large'

const FOLDER: Record<Exclude<PoiImageVariant, 'large'>, string> = {
  thumb: 'thumbnails',
  cover: 'cover',
  hero: 'carousel-image',
}

export function poiImageUrl(identifier: string, basename: string, variant: PoiImageVariant) {
  if (!basename) return ''
  const file = `${basename}.webp`
  return variant === 'large'
    ? `/assets/poi/${identifier}/${file}`
    : `/assets/poi/${identifier}/${FOLDER[variant]}/${file}`
}
