import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { GeoProvider } from './hooks/useGeolocation'
import { I18nProvider } from './i18n'

function LocationProbe() {
  const { pathname } = useLocation()
  return <span data-testid="path">{pathname}</span>
}

describe('App', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('mengarahkan kunjungan pertama dari rute mana pun ke onboarding', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/map?poi=sumur-mas']}>
          <I18nProvider>
            <GeoProvider>
              <LocationProbe />
              <App />
            </GeoProvider>
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getByTestId('path')).toHaveTextContent('/onboarding')
  })

  it('renders the home navigation', () => {
    localStorage.setItem('onboarded', 'true')
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <I18nProvider>
            <GeoProvider>
              <App />
            </GeoProvider>
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getByRole('link', { name: 'Beranda' })).toBeTruthy()
  })
})
