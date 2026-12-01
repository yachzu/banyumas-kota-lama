import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import App from './App'
import { GeoProvider } from './hooks/useGeolocation'
import { I18nProvider } from './i18n'

describe('App', () => {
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
