import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GeoProvider, useGeolocation } from './useGeolocation'

let watchSuccess: ((position: GeolocationPosition) => void) | undefined
let watchError: ((error: GeolocationPositionError) => void) | undefined
const watchPosition = vi.fn((success: (position: GeolocationPosition) => void, error: (err: GeolocationPositionError) => void) => {
  watchSuccess = success
  watchError = error
  return 1
})
const clearWatch = vi.fn()

function Probe() {
  const { request } = useGeolocation()
  return (
    <button type="button" onClick={request}>
      enable
    </button>
  )
}

function OutcomeProbe() {
  const { request } = useGeolocation()
  const [outcome, setOutcome] = useState('')
  return (
    <>
      <button type="button" onClick={() => void request().then(setOutcome)}>
        enable
      </button>
      <span data-testid="outcome">{outcome}</span>
    </>
  )
}

function renderProvider(children = <Probe />) {
  return render(<GeoProvider>{children}</GeoProvider>)
}

describe('GeoProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    watchPosition.mockClear()
    clearWatch.mockClear()
    watchSuccess = undefined
    watchError = undefined
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, clearWatch, getCurrentPosition: vi.fn() },
    })
  })
  afterEach(cleanup)

  it('resolves granted when the watch reports a position', async () => {
    renderProvider(<OutcomeProbe />)
    fireEvent.click(screen.getByRole('button', { name: 'enable' }))
    act(() => {
      watchSuccess?.({
        coords: { latitude: -7.521, longitude: 109.2945, accuracy: 8 },
      } as GeolocationPosition)
    })
    await waitFor(() => expect(screen.getByTestId('outcome')).toHaveTextContent('granted'))
  })

  it('resolves denied when the watch reports an error', async () => {
    renderProvider(<OutcomeProbe />)
    fireEvent.click(screen.getByRole('button', { name: 'enable' }))
    act(() => {
      watchError?.({ code: 1 } as GeolocationPositionError)
    })
    await waitFor(() => expect(screen.getByTestId('outcome')).toHaveTextContent('denied'))
  })

  it('resolves timeout when the permission prompt is not answered', async () => {
    vi.useFakeTimers()
    try {
      renderProvider(<OutcomeProbe />)
      fireEvent.click(screen.getByRole('button', { name: 'enable' }))
      act(() => {
        vi.advanceTimersByTime(15000)
      })
      await act(async () => {})
      expect(screen.getByTestId('outcome')).toHaveTextContent('timeout')
    } finally {
      vi.useRealTimers()
    }
  })

  it('resolves unsupported without a geolocation API', async () => {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: undefined })
    renderProvider(<OutcomeProbe />)
    fireEvent.click(screen.getByRole('button', { name: 'enable' }))
    await waitFor(() => expect(screen.getByTestId('outcome')).toHaveTextContent('unsupported'))
  })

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
