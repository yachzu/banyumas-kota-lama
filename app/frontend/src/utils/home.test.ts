import { describe, expect, it } from 'vitest'
import type { POI } from '../api/types'
import { distanceMeters } from './distance'
import { progressPhases, recommendedFromOrdered, routeEstimate, topPopular } from './home'

function poi(identifier: string, likeCount: number, lat = 0, lng = 0): POI {
  return {
    id: identifier,
    identifier,
    nama: identifier,
    kategori: { id: 1, nama: 'Kategori' },
    latitude: lat,
    longitude: lng,
    galeri_urls: [],
    metadata: {},
    like_count: likeCount,
    liked_by_me: false,
  }
}

describe('progressPhases', () => {
  it('membagi total POI menjadi tiga tahap', () => {
    expect(progressPhases(1)).toEqual([1, 0, 0])
    expect(progressPhases(12)).toEqual([4, 4, 4])
    expect(progressPhases(15)).toEqual([5, 5, 5])
    expect(progressPhases(7)).toEqual([3, 3, 1])
    expect(progressPhases(0)).toEqual([0, 0, 0])
  })
})

describe('recommendedFromOrdered', () => {
  const ordered = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((identifier) => poi(identifier, 0))

  it('melewati tiga terdekat dan mengambil maksimal lima yang belum dikunjungi', () => {
    expect(recommendedFromOrdered(ordered, ['d']).map((item) => item.identifier)).toEqual([
      'e',
      'f',
      'g',
    ])
  })

  it('memakai situs 4–8 saat semua sudah dikunjungi', () => {
    const all = ordered.map((item) => item.identifier)
    expect(recommendedFromOrdered(ordered, all).map((item) => item.identifier)).toEqual([
      'd',
      'e',
      'f',
      'g',
    ])
  })
})

describe('topPopular', () => {
  it('mengurutkan like count turun, tie-break identifier, maksimal lima', () => {
    const list = [
      poi('f', 6),
      poi('a', 148),
      poi('c', 96),
      poi('e', 58),
      poi('b', 121),
      poi('d', 74),
    ]
    expect(topPopular(list).map((item) => item.identifier)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('routeEstimate', () => {
  it('menjumlah jarak berurutan dan durasi jalan 4,5 km/jam', () => {
    const list = [poi('a', 0, -7.5, 109.2), poi('b', 0, -7.51, 109.21)]
    const expected = distanceMeters(-7.5, 109.2, -7.51, 109.21)
    const result = routeEstimate(list)
    expect(result.identifiers).toEqual(['a', 'b'])
    expect(result.distanceM).toBeCloseTo(expected, 6)
    expect(result.durationS).toBeCloseTo(expected / 1.25, 6)
    expect(result.stopDistancesM).toHaveLength(2)
    expect(result.stopDistancesM[0]).toBe(0)
    expect(result.stopDistancesM[1]).toBeCloseTo(expected, 6)
  })

  it('menambahkan kaki origin ke situs pertama', () => {
    const list = [poi('a', 0, -7.5, 109.2), poi('b', 0, -7.51, 109.21)]
    const origin = { lat: -7.49, lng: 109.19 }
    const firstLeg = distanceMeters(origin.lat, origin.lng, -7.5, 109.2)
    const between = distanceMeters(-7.5, 109.2, -7.51, 109.21)
    const result = routeEstimate(list, origin)
    expect(result.distanceM).toBeCloseTo(firstLeg + between, 6)
    expect(result.durationS).toBeCloseTo((firstLeg + between) / 1.25, 6)
    expect(result.stopDistancesM).toHaveLength(2)
    expect(result.stopDistancesM[0]).toBeCloseTo(firstLeg, 6)
    expect(result.stopDistancesM[1]).toBeCloseTo(firstLeg + between, 6)
  })
})
