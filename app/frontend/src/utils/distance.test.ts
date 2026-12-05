import { describe, expect, it } from 'vitest'
import { formatDistance, snapOrigin } from './distance'

describe('formatDistance', () => {
  it('memakai meter di bawah 1 km', () => {
    expect(formatDistance(0)).toBe('0 m')
    expect(formatDistance(12.6)).toBe('13 m')
    expect(formatDistance(850)).toBe('850 m')
    expect(formatDistance(999)).toBe('999 m')
    expect(formatDistance(1000)).toBe('1.00 km')
    expect(formatDistance(1500)).toBe('1.50 km')
  })
})

describe('snapOrigin', () => {
  it('membulatkan origin ke tiga desimal agar getaran GPS memakai kunci yang sama', () => {
    expect(snapOrigin({ lat: -7.5210348, lng: 109.2945012 })).toEqual({
      lat: -7.521,
      lng: 109.295,
    })
    expect(snapOrigin({ lat: -7.5210391, lng: 109.2945031 })).toEqual({
      lat: -7.521,
      lng: 109.295,
    })
    expect(snapOrigin({ lat: -7.5224, lng: 109.2944 })).toEqual({
      lat: -7.522,
      lng: 109.294,
    })
  })
})
