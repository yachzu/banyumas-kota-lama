// Google Advanced Markers-style pin: background, border, glyph and scale are
// the knobs (like PinElement), rendered as one SVG so Leaflet can position it
// by its tip.
export const PIN_RED = '#EA4335'
export const PIN_VISITED = '#A8AD9F'

type PinOptions = {
  background?: string
  borderColor?: string
  glyph?: string
  glyphColor?: string
  active?: boolean
  done?: boolean
  badge?: number
}

export function pinHtml({
  background = PIN_RED,
  borderColor = 'var(--surface)',
  glyph,
  glyphColor = '#FFFFFF',
  active = false,
  done = false,
  badge,
}: PinOptions = {}) {
  const glyphMarkup = glyph
    ? `<text x="14" y="18" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="600" fill="${glyphColor}">${glyph}</text>`
    : `<circle cx="14" cy="14" r="4.5" fill="${glyphColor}" stroke="none"/>`

  return `<div class="map-pin-box${done ? ' map-pin-box--done' : ''}"><svg class="map-pin${
    active ? ' map-pin--active' : ''
  }" width="22" height="32" viewBox="0 0 28 40" aria-hidden="true"><path d="M14 1C6.8 1 1 6.8 1 14c0 9.6 13 25 13 25s13-15.4 13-25C27 6.8 21.2 1 14 1Z" fill="${background}" stroke="${borderColor}" stroke-width="2"/>${glyphMarkup}</svg>${
    badge ? `<span class="map-pin__badge">${badge}</span>` : ''
  }</div>`
}
