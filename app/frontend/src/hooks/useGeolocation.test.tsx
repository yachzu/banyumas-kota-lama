import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GeoProvider, useGeolocation } from './useGeolocation'

const watchPosition = vi.fn(() => 1)
const clearWatch = vi.fn()

function Probe() {
  const { request } = useGeolocation()
  return (
    <button type="button" onClick={request}>
      enable
    </button>
  )
}

function renderProvider() {
  return render(
    <GeoProvider>
      <Probe />
    </GeoProvider>,
  )
}

describe('GeoProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    watchPosition.mockClear()
    clearWatch.mockClear()
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, clearWatch, getCurrentPosition: vi.fn() },
    })
  })
  afterEach(cleanup)

  it('does not watch before onboarding or an explicit request', () => {
    renderProvider()
    expect(watchPosition).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'enable' }))
    expect(watchPosition).toHaveBeenCalledTimes(1)
  })

  it('watches on mount for onboarded visitors', () => {
    localStorage.setItem('onboarded', 'true')
    renderProvider()
    expect(watchPosition).toHaveBeenCalledTimes(1)
  })
})
