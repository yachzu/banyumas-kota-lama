import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { useKategori, usePOI } from '../api/hooks'
import { useGeolocation } from '../hooks/useGeolocation'
import { useVisited } from '../hooks/useVisited'
import { I18nProvider } from '../i18n'
import { HomePage } from './HomePage'

vi.mock('../api/hooks', () => ({ usePOI: vi.fn(), useKategori: vi.fn() }))
vi.mock('../hooks/useGeolocation', () => ({ useGeolocation: vi.fn() }))
vi.mock('../hooks/useVisited', () => ({ useVisited: vi.fn() }))

describe('HomePage error state', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(useGeolocation).mockReturnValue({ retry: vi.fn() } as never)
    vi.mocked(useVisited).mockReturnValue([] as never)
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('menampilkan pesan server untuk 5xx asli dari body message', () => {
    vi.mocked(usePOI).mockReturnValue({
      data: undefined, isPending: false, isError: true,
      error: Object.assign(new Error('gagal mengambil data POI'), { status: 500 }),
      refetch: vi.fn(),
    } as never)
    vi.mocked(useKategori).mockReturnValue({
      data: undefined, isPending: false, isError: false, error: null, refetch: vi.fn(),
    } as never)

    render(
      <MemoryRouter>
        <I18nProvider>
          <HomePage />
        </I18nProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Server sedang bermasalah. Coba lagi beberapa saat lagi.',
    )
  })
})
