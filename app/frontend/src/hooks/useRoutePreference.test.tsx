import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useRoutePreference } from './useRoutePreference'

afterEach(() => {
  localStorage.clear()
})

describe('useRoutePreference', () => {
  it('memakai peta aplikasi secara default', () => {
    const { result } = renderHook(() => useRoutePreference())
    expect(result.current.routeApp).toBe('inapp')
  })

  it('menyimpan pilihan Google Maps per perangkat', () => {
    const { result } = renderHook(() => useRoutePreference())
    act(() => result.current.setRouteApp('external'))
    expect(result.current.routeApp).toBe('external')
    expect(localStorage.getItem('routeAppPreference')).toBe('external')

    const { result: reloaded } = renderHook(() => useRoutePreference())
    expect(reloaded.current.routeApp).toBe('external')
  })
})
