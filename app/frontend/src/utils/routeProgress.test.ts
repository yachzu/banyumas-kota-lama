import { describe, expect, it } from 'vitest'
import { remainingDistancesToStops, remainingFromStopDistances } from './routeProgress'

// ~1.11 km per 0.01 degrees of latitude at the equator.
const line: [number, number][] = [
  [0, 0],
  [0, 0.01],
  [0, 0.02],
]
const stops = [
  { latitude: 0, longitude: 0 },
  { latitude: 0, longitude: 0.01 },
  { latitude: 0, longitude: 0.02 },
]

describe('remainingDistancesToStops', () => {
  it('menghitung sisa dari posisi user ke tiap situs sepanjang rute', () => {
    const distances = remainingDistancesToStops(line, stops, { lat: 0, lng: 0 })
    expect(distances).toHaveLength(3)
    expect(distances[0]).toBe(0)
    expect(distances[1]).toBeGreaterThan(1000)
    expect(distances[1]).toBeLessThan(1200)
    expect(distances[2]).toBeGreaterThan(2100)
    expect(distances[2]).toBeLessThan(2400)
  })

  it('menyusutkan baris situs setelah user berjalan', () => {
    const atStart = remainingDistancesToStops(line, stops, { lat: 0, lng: 0 })
    const atMiddle = remainingDistancesToStops(line, stops, { lat: 0, lng: 0.01 })
    expect(atMiddle[2]).toBeLessThan(atStart[2])
    expect(atMiddle[0]).toBe(0)
    expect(atMiddle[1]).toBe(0)
  })

  it('memakai seluruh rute dari awal saat tanpa posisi user', () => {
    const distances = remainingDistancesToStops(line, stops)
    expect(distances[0]).toBe(0)
    expect(distances[1]).toBeGreaterThan(1000)
    expect(distances[2]).toBeGreaterThan(2100)
  })

  it('tidak pernah negatif untuk situs yang sudah terlewati', () => {
    const distances = remainingDistancesToStops(line, stops, { lat: 0, lng: 0.02 })
    expect(distances).toEqual([0, 0, 0])
  })
})

describe('remainingFromStopDistances', () => {
  it('mengurangi jarak kumulatif backend dengan posisi user', () => {
    const cumulativeStopDistances = [1112, 2224]
    const atStart = remainingFromStopDistances(cumulativeStopDistances, line, {
      lat: 0,
      lng: 0,
    })
    expect(atStart).toEqual(cumulativeStopDistances)

    const atMiddle = remainingFromStopDistances(cumulativeStopDistances, line, {
      lat: 0,
      lng: 0.01,
    })
    expect(atMiddle[0]).toBeLessThan(1)
    expect(atMiddle[1]).toBeGreaterThan(1000)
    expect(atMiddle[1]).toBeLessThan(1200)
  })
})
