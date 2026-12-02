import { describe, expect, it } from 'vitest'
import { PIN_NEUTRAL, PIN_RED, pinHtml } from './marker'

describe('pinHtml', () => {
  it('membangun pin dengan wrapper glyph, dot, cakram, dan centang lucide', () => {
    const html = pinHtml()
    expect(html).toContain('class="map-pin"')
    expect(html).toContain('map-pin__glyph-bg')
    expect(html).toContain('map-pin__glyph-dot')
    expect(html).toContain('map-pin__glyph-check')
    expect(html).toContain('m9 12 2 2 4-4')
    expect(html).toContain('map-pin__badge')
  })

  it('tidak membakar warna di markup supaya state bisa dianimasikan CSS', () => {
    const html = pinHtml()
    expect(html).not.toContain(PIN_RED)
    expect(html).not.toContain(PIN_NEUTRAL)
    expect(html).not.toContain('fill="#')
  })

  it('menaruh badge urutan saat diberikan', () => {
    expect(pinHtml(3)).toContain('map-pin__badge">3<')
    expect(pinHtml()).toContain('map-pin__badge"></span>'.replace('span', 'div'))
  })
})
