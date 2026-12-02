import { describe, expect, it } from 'vitest'
import { PIN_NEUTRAL, PIN_RED, pinHtml } from './marker'

describe('pinHtml', () => {
  it('membangun pin dengan dot, dot terkunjungi, dan centang', () => {
    const html = pinHtml()
    expect(html).toContain('map-pin__body')
    expect(html).toContain('map-pin__dot map-pin__dot--visited')
    expect(html).toContain('map-pin__check')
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
    expect(pinHtml()).toContain('map-pin__badge"></span>')
  })
})
