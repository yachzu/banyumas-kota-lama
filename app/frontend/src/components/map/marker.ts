// Google Advanced Markers-style pin. Colours and glyph visibility live in CSS
// so a marker can change state without being rebuilt (smooth fill transition).
export const PIN_RED = '#EA4335'
export const PIN_NEUTRAL = '#5C6B66'

export function pinHtml(badge?: number) {
  return `<div class="map-pin-box"><div class="map-pin"><svg class="map-pin__pin" width="22" height="32" viewBox="0 0 28 40" aria-hidden="true"><path class="map-pin__body" d="M14 1C6.8 1 1 6.8 1 14c0 9.6 13 25 13 25s13-15.4 13-25C27 6.8 21.2 1 14 1Z"/></svg><div class="map-pin__glyph"><div class="map-pin__glyph-bg"></div><svg class="map-pin__glyph-dot" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/></svg><svg class="map-pin__glyph-check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg></div></div><div class="map-pin__badge">${badge ?? ''}</div></div>`
}
