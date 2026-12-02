// Google Advanced Markers-style pin. Colours and glyph visibility live in CSS
// so a marker can change state without being rebuilt (smooth fill transition).
export const PIN_RED = '#EA4335'
export const PIN_NEUTRAL = '#5C6B66'

export function pinHtml(badge?: number) {
  return `<div class="map-pin-box"><svg class="map-pin" width="22" height="32" viewBox="0 0 28 40" aria-hidden="true"><path class="map-pin__body" d="M14 1C6.8 1 1 6.8 1 14c0 9.6 13 25 13 25s13-15.4 13-25C27 6.8 21.2 1 14 1Z"/><circle class="map-pin__dot" cx="14" cy="14" r="4.5"/><circle class="map-pin__dot map-pin__dot--visited" cx="14" cy="14" r="6"/><path class="map-pin__check" d="M10.6 14.1 L13 16.5 L17.5 12"/></svg><span class="map-pin__badge">${badge ?? ''}</span></div>`
}
