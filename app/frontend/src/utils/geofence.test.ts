import { describe, expect, it } from 'vitest'
import { pointInFeature, resolveVisit, type GeoFeature } from './geofence'

const square = (identifier: string, lng: number, lat: number, size = 0.001): GeoFeature => ({
  properties: { identifier, nama: identifier, kind: 'building' },
  geometry: {
    type: 'Polygon',
    coordinates: [[[lng - size, lat - size], [lng + size, lat - size], [lng + size, lat + size], [lng - size, lat + size], [lng - size, lat - size]]],
  },
})

describe('geofence', () => {
  it('detects a point inside and outside a polygon', () => {
    const feature = square('museum', 109.294, -7.514)
    expect(pointInFeature(109.294, -7.514, feature)).toBe(true)
    expect(pointInFeature(109.3, -7.514, feature)).toBe(false)
  })

  it('prefers building over area', () => {
    const area = square('kota-lama', 109.294, -7.514, 0.01)
    area.properties = { ...area.properties, kind: 'area', area_level: 1 }
    const building = square('museum', 109.294, -7.514, 0.001)
    expect(resolveVisit([area, building], -7.514, 109.294, 8)?.properties.identifier).toBe('museum')
  })

  it('rejects poor GPS accuracy', () => {
    const feature = square('museum', 109.294, -7.514)
    expect(resolveVisit([feature], -7.514, 109.294, 25)).toBeNull()
  })
})
