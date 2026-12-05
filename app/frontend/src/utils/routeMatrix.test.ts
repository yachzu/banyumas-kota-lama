import { describe, expect, it } from 'vitest'
import type { POI, WalkMatrix } from '../api/types'
import { itineraryFromMatrix } from './routeMatrix'

function poi(identifier: string): POI {
  return {
    id: identifier,
    identifier,
    nama: identifier,
    kategori: { id: 1, nama: 'Kategori' },
    latitude: 0,
    longitude: 0,
    galeri_urls: [],
    metadata: {},
    like_count: 0,
    liked_by_me: false,
  }
}

const a = poi('a')
const b = poi('b')
const c = poi('c')

const data: Pick<WalkMatrix, 'pois' | 'matrix'> = {
  pois: [
    { identifier: 'a', distance_m: 1000, duration_s: 800 },
    { identifier: 'b', distance_m: 1500, duration_s: 1200 },
    { identifier: 'c', distance_m: 1800, duration_s: 1440 },
  ],
  matrix: {
    identifiers: ['a', 'b', 'c'],
    distance_m: [
      [0, 500, 300],
      [500, 0, 200],
      [300, 200, 0],
    ],
    duration_s: [
      [0, 400, 240],
      [400, 0, 160],
      [240, 160, 0],
    ],
  },
}

describe('itineraryFromMatrix', () => {
  it('menjumlah leg origin lalu pairwise sesuai urutan rute', () => {
    expect(itineraryFromMatrix([a, b, c], data)).toEqual({
      identifiers: ['a', 'b', 'c'],
      distanceM: 1700,
      durationS: 1360,
      stopDistancesM: [1000, 1500, 1700],
    })
  })

  it('mengikuti urutan rute, bukan urutan matrix', () => {
    expect(itineraryFromMatrix([c, a, b], data)).toEqual({
      identifiers: ['c', 'a', 'b'],
      distanceM: 2600,
      durationS: 2080,
      stopDistancesM: [1800, 2100, 2600],
    })
  })

  it('mengembalikan undefined bila identifier tidak ada di matrix', () => {
    const missing = {
      ...data,
      matrix: {
        ...data.matrix!,
        identifiers: ['a', 'c'],
      },
    }
    expect(itineraryFromMatrix([a, b], missing)).toBeUndefined()
  })

  it('mengembalikan undefined bila baris matrix lebih pendek dari identifier', () => {
    const short = {
      ...data,
      matrix: {
        ...data.matrix!,
        distance_m: [
          [0, 500, 300],
          [500, 0],
          [300, 200, 0],
        ],
      },
    }
    expect(itineraryFromMatrix([b, c], short)).toBeUndefined()
  })

  it('memakai baris pois untuk satu POI tanpa matrix', () => {
    expect(itineraryFromMatrix([a], { pois: data.pois })).toEqual({
      identifiers: ['a'],
      distanceM: 1000,
      durationS: 800,
      stopDistancesM: [1000],
    })
  })

  it('mengembalikan itinerary kosong untuk daftar kosong', () => {
    expect(itineraryFromMatrix([], { pois: [] })).toEqual({
      identifiers: [],
      distanceM: 0,
      durationS: 0,
      stopDistancesM: [],
    })
  })
})
