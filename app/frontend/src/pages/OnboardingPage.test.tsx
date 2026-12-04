import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useGeolocation } from '../hooks/useGeolocation'
import { I18nProvider } from '../i18n'
import { OnboardingPage } from './OnboardingPage'

vi.mock('../hooks/useGeolocation', () => ({ useGeolocation: vi.fn() }))

function PageProbe() {
  const { pathname } = useLocation()
  return <span data-testid="path">{pathname}</span>
}

function renderPage(entry: string | { pathname: string; state: { from: string } }) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <I18nProvider>
        <Routes>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/home" element={<PageProbe />} />
          <Route path="/poi/:identifier" element={<PageProbe />} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )
}

describe('OnboardingPage', () => {
  const request = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    request.mockClear()
    vi.mocked(useGeolocation).mockReturnValue({ request } as never)
  })
  afterEach(cleanup)

  it('selects a language and starts the tour', () => {
    renderPage('/onboarding')

    const indonesia = screen.getByRole('button', { name: 'Indonesia' })
    expect(indonesia.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByRole('button', { name: 'English' }).getAttribute('aria-pressed')).toBe('true')
    expect(localStorage.getItem('langPreference')).toBe('en')

    fireEvent.click(screen.getByRole('button', { name: 'Start exploring' }))
    expect(localStorage.getItem('onboarded')).toBe('true')
    expect(screen.getByTestId('path')).toHaveTextContent('/home')
  })

  it('returns to the scanned POI after onboarding', () => {
    renderPage({ pathname: '/onboarding', state: { from: '/poi/kota-lama-banyumas' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mulai jelajah' }))
    expect(request).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('path')).toHaveTextContent('/poi/kota-lama-banyumas')
    expect(localStorage.getItem('onboarded')).toBe('true')
  })

  it('falls back to home without a target', () => {
    renderPage('/onboarding')
    fireEvent.click(screen.getByRole('button', { name: 'Mulai jelajah' }))
    expect(screen.getByTestId('path')).toHaveTextContent('/home')
  })

  it('requests location permission from the GPS card', () => {
    renderPage('/onboarding')
    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan lokasi' }))
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('sends returning visitors straight to home', () => {
    localStorage.setItem('onboarded', 'true')
    renderPage('/onboarding')
    expect(screen.getByTestId('path')).toHaveTextContent('/home')
  })
})
