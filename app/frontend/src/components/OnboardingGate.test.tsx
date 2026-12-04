import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { OnboardingGate } from './OnboardingGate'

function FromProbe() {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  return <span data-testid="from">{from ?? 'none'}</span>
}

function renderAt(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/onboarding" element={<FromProbe />} />
        <Route
          path="/poi/:identifier"
          element={
            <OnboardingGate>
              <span>detail</span>
            </OnboardingGate>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('OnboardingGate', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('redirects a first visit to onboarding with the target path', () => {
    renderAt('/poi/kota-lama-banyumas?source=qr')
    expect(screen.getByTestId('from')).toHaveTextContent('/poi/kota-lama-banyumas?source=qr')
    expect(screen.queryByText('detail')).not.toBeInTheDocument()
  })

  it('lets an onboarded visitor through', () => {
    localStorage.setItem('onboarded', 'true')
    renderAt('/poi/kota-lama-banyumas')
    expect(screen.getByText('detail')).toBeInTheDocument()
  })
})
