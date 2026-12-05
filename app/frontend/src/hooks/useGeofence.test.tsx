import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadBoundaries, resolveVisit, type GeoFeature } from '../utils/geofence'
import { markVisited } from '../utils/visits'
import { playChime } from '../utils/chime'
import { useGeolocation } from './useGeolocation'
import { useGeofence } from './useGeofence'

vi.mock('../utils/geofence', () => ({ loadBoundaries: vi.fn(), resolveVisit: vi.fn() }))
vi.mock('../utils/visits', () => ({ markVisited: vi.fn(() => true) }))
vi.mock('../utils/chime', () => ({ playChime: vi.fn() }))
vi.mock('./useGeolocation', () => ({ useGeolocation: vi.fn() }))

const feature = {
  properties: { identifier: 'alun-alun', nama: 'Alun-Alun Banyumas' },
  geometry: { type: 'Polygon', coordinates: [] },
} as unknown as GeoFeature

const position = (lat: number) => ({ lat, lng: 109.29, accuracy: 8, retry: vi.fn() })

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(loadBoundaries).mockResolvedValue([feature])
  vi.mocked(resolveVisit).mockReturnValue(feature)
  vi.mocked(markVisited).mockReturnValue(true)
  vi.mocked(useGeolocation).mockReturnValue(position(-7.521) as never)
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('useGeofence', () => {
  it('membatalkan dwell saat posisi hilang sebelum 2 detik', async () => {
    const { result, rerender } = renderHook(() => useGeofence())
    await act(async () => {})

    vi.mocked(useGeolocation).mockReturnValue({ retry: vi.fn() } as never)
    rerender()
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(result.current).toBeNull()
    expect(playChime).not.toHaveBeenCalled()
  })

  it('mengumumkan setelah dwell tanpa update posisi baru', async () => {
    const { result } = renderHook(() => useGeofence())
    await act(async () => {})

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(result.current).toEqual({ identifier: 'alun-alun', nama: 'Alun-Alun Banyumas' })
    expect(playChime).toHaveBeenCalledTimes(1)
  })

  it('mengumumkan kunjungan setelah dwell, membunyikan chime, lalu hilang setelah 5 detik', async () => {
    const { result, rerender } = renderHook(() => useGeofence())
    await act(async () => {})

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    vi.mocked(useGeolocation).mockReturnValue(position(-7.5209) as never)
    rerender()
    expect(result.current).toEqual({ identifier: 'alun-alun', nama: 'Alun-Alun Banyumas' })
    expect(playChime).toHaveBeenCalledTimes(1)

    act(() => {
      vi.advanceTimersByTime(4999)
    })
    expect(result.current).toEqual({ identifier: 'alun-alun', nama: 'Alun-Alun Banyumas' })

    act(() => {
      vi.advanceTimersByTime(2)
    })
    expect(result.current).toBeNull()
  })
})
