import { describe, expect, it } from 'vitest'
import { snapOrigin } from './distance'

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
