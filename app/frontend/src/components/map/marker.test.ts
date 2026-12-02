import { describe, expect, it } from 'vitest'
import { PIN_RED, PIN_VISITED, pinHtml } from './marker'

describe('pinHtml', () => {
  it('memakai merah Google, border token, dan glyph titik putih secara default', () => {
    const html = pinHtml()
    expect(html).toContain(`fill="${PIN_RED}"`)
    expect(html).toContain('stroke="var(--surface)"')
    expect(html).toContain('<circle cx="14" cy="14" r="4.5"')
    expect(html).not.toContain('map-pin--active')
  })

  it('mendukung glyph teks seperti PinElement', () => {
    const html = pinHtml({ glyph: '3', glyphColor: '#000000' })
    expect(html).toContain('<text')
    expect(html).toContain('>3</text>')
    expect(html).toContain('fill="#000000"')
    expect(html).not.toContain('<circle')
  })

  it('menandai state aktif, terkunjungi, dan badge urutan', () => {
    const html = pinHtml({ active: true, done: true, badge: 2, background: PIN_VISITED })
    expect(html).toContain('map-pin--active')
    expect(html).toContain('map-pin-box--done')
    expect(html).toContain('map-pin__badge">2<')
    expect(html).toContain(`fill="${PIN_VISITED}"`)
  })
})
