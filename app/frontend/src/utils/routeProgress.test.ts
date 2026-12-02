import { describe, expect, it } from 'vitest'
import { remainingRoute } from './routeProgress'

// ~2.22 km per 0.02 degrees of latitude at the equator.
const line: [number, number][] = [
  [0, 0],
  [0, 0.01],
  [0, 0.02],
]

describe('remainingRoute', () => {
  it('menghitung seluruh rute saat pengguna di titik awal', () => {
    const { distanceM } = remainingRoute(line, { lat: 0, lng: 0 })
    expect(distanceM).toBeGreaterThan(2000)
    expect(distanceM).toBeLessThan(2400)
  })

  it('menyisakan nol saat pengguna sudah di titik akhir', () => {
    expect(remainingRoute(line, { lat: 0, lng: 0.02 }).distanceM).toBe(0)
  })

  it('menghitung sisa dari vertex terdekat di tengah rute', () => {
    const { distanceM } = remainingRoute(line, { lat: 0, lng: 0.009 })
    expect(distanceM).toBeGreaterThan(1000)
    expect(distanceM).toBeLessThan(1300)
  })

  it('memakai seluruh rute tanpa posisi pengguna', () => {
    const { distanceM, durationS } = remainingRoute(line)
    expect(distanceM).toBeGreaterThan(2000)
    expect(distanceM).toBeLessThan(2500)
    expect(durationS).toBeCloseTo(distanceM / 1.25, 5)
  })
})
