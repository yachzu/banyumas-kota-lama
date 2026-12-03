import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { useKategori, useNarasi, usePOI, useWalkMatrix } from '../api/hooks'
import { api } from '../api/client'
import { useGeolocation } from '../hooks/useGeolocation'
import { useVisited } from '../hooks/useVisited'
import { I18nProvider } from '../i18n'
import { HomePage } from './HomePage'

vi.mock('../api/hooks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/hooks')>()
  return {
    ruteQuery: actual.ruteQuery,
    usePOI: vi.fn(),
    useKategori: vi.fn(),
    useNarasi: vi.fn(),
    useWalkMatrix: vi.fn(),
  }
})
vi.mock('../api/client', () => ({
  api: { rute: vi.fn(() => new Promise(() => {})) },
}))
vi.mock('../hooks/useGeolocation', () => ({ useGeolocation: vi.fn() }))
vi.mock('../hooks/useVisited', () => ({ useVisited: vi.fn() }))

class AutoIntersectionObserver {
  private readonly callback: IntersectionObserverCallback

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
  }

  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as never,
    )
  }

  disconnect() {}

  unobserve() {}
}

describe('HomePage jarak dari matriks', () => {
  const poi = {
    id: 'sumur-mas',
    identifier: 'sumur-mas',
    nama: 'Sumur Mas',
    kategori: { id: 1, nama: 'Kawasan Bersejarah' },
    latitude: -7.5141785,
    longitude: 109.2938199,
    galeri_urls: [],
    metadata: {},
    like_count: 3,
    liked_by_me: false,
  }

  const renderHome = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <I18nProvider>
            <HomePage />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )

  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('IntersectionObserver', AutoIntersectionObserver)
    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.521,
      lng: 109.2945,
      accuracy: 8,
      retry: vi.fn(),
    } as never)
    vi.mocked(useVisited).mockReturnValue([] as never)
    vi.mocked(usePOI).mockReturnValue({
      data: { data: [poi] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(useKategori).mockReturnValue({
      data: { data: [] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(useNarasi).mockReturnValue({ data: undefined } as never)
    vi.mocked(useWalkMatrix).mockReturnValue({ data: undefined } as never)
    vi.mocked(api.rute).mockClear()
    vi.mocked(api.rute).mockImplementation(() => new Promise(() => {}))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('menunda request rute kategori sampai section terlihat', async () => {
    let intersect: (() => void) | undefined
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          intersect = () =>
            callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never)
        }
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    vi.mocked(usePOI).mockReturnValue({
      data: { data: [poi, { ...poi, id: 'b', identifier: 'b', latitude: -7.52 }] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(useKategori).mockReturnValue({
      data: { data: [{ id: 1, nama: 'Kawasan Bersejarah' }] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)

    renderHome()
    expect(await screen.findByText('Mulai rute')).toBeInTheDocument()
    expect(api.rute).not.toHaveBeenCalled()

    act(() => intersect?.())
    await waitFor(() => expect(api.rute).toHaveBeenCalled())
  })

  it('memakai jarak dan waktu ORS tanpa ≈', () => {
    vi.mocked(useWalkMatrix).mockReturnValue({
      data: {
        data: {
          pois: [{ identifier: 'sumur-mas', distance_m: 1500, duration_s: 720 }],
          source: 'ors',
        },
      },
    } as never)
    renderHome()
    expect(screen.getAllByText('1.50 km').length).toBeGreaterThan(0)
    expect(screen.getAllByText('12 mnt').length).toBeGreaterThan(0)
    expect(screen.getAllByText('1.50 km')[0]).toHaveClass('whitespace-nowrap')
  })

  it('menahan tombol dan satuan tetap satu baris saat angka panjang', () => {
    vi.mocked(usePOI).mockReturnValue({
      data: {
        data: [
          { ...poi, identifier: 'a', id: 'a', latitude: -7.7, longitude: 109.29 },
          { ...poi, identifier: 'b', id: 'b', latitude: -7.71, longitude: 109.3 },
        ],
      },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(useKategori).mockReturnValue({
      data: { data: [{ id: 1, nama: 'Kawasan Bersejarah' }] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    renderHome()
    const link = screen.getByRole('link', { name: 'Mulai rute' })
    expect(link).toHaveClass('shrink-0', 'whitespace-nowrap')
    expect(screen.getAllByText(/\d+\.\d\d km/)[0]).toHaveClass('whitespace-nowrap')
  })

  it('menandai ≈ saat matriks memakai fallback', () => {
    vi.mocked(useWalkMatrix).mockReturnValue({
      data: {
        data: {
          pois: [{ identifier: 'sumur-mas', distance_m: 1500, duration_s: 720 }],
          source: 'straight',
        },
      },
    } as never)
    renderHome()
    expect(screen.getAllByText('≈1.50 km').length).toBeGreaterThan(0)
    expect(screen.getAllByText('≈12 mnt').length).toBeGreaterThan(0)
  })

  it('memakai jarak kumulatif dari respons rute yang sama dengan header', async () => {
    const sites = Array.from({ length: 3 }, (_, index) => ({
      ...poi,
      id: `situs-${index}`,
      identifier: `situs-${index}`,
      nama: `Situs ${index}`,
      latitude: -7.52 + index * 0.001,
      longitude: 109.294,
    }))
    vi.mocked(usePOI).mockReturnValue({
      data: { data: sites },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(useKategori).mockReturnValue({
      data: { data: [{ id: 1, nama: 'Kawasan Bersejarah' }] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(api.rute).mockResolvedValue({
      data: {
        geometry: { type: 'LineString', coordinates: [] },
        distance_m: 1800,
        duration_s: 1300,
        stop_distances_m: [1000, 1500, 1800],
        source: 'ors',
        fallback: false,
      },
      meta: { total: 1 },
    } as never)
    renderHome()
    await waitFor(() => expect(screen.getByText('1.50 km')).toBeInTheDocument())
    expect(screen.getByText('1.00 km')).toBeInTheDocument()
    expect(screen.getAllByText('1.80 km').length).toBeGreaterThanOrEqual(2)
  })

  it('menghitung label dari seluruh situs kategori dan menampilkan +n situs lainnya', () => {
    const categoryPois = Array.from({ length: 7 }, (_, index) => ({
      ...poi,
      id: `situs-${index}`,
      identifier: `situs-${index}`,
      nama: `Situs ${index}`,
      latitude: -7.52 + index * 0.001,
      longitude: 109.294,
    }))
    vi.mocked(usePOI).mockReturnValue({
      data: { data: categoryPois },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(useKategori).mockReturnValue({
      data: { data: [{ id: 1, nama: 'Kawasan Bersejarah' }] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    vi.mocked(useVisited).mockReturnValue(
      categoryPois.slice(0, 6).map((item) => item.identifier) as never,
    )
    renderHome()
    expect(screen.getByText('6 / 7 dikunjungi')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '+2 situs lainnya' })).toBeInTheDocument()
    expect(screen.queryByText(/7 situs/)).not.toBeInTheDocument()
  })
})

describe('HomePage error state', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(useGeolocation).mockReturnValue({ retry: vi.fn() } as never)
    vi.mocked(useVisited).mockReturnValue([] as never)
    vi.mocked(useWalkMatrix).mockReturnValue({ data: undefined } as never)
    vi.mocked(useNarasi).mockReturnValue({ data: undefined } as never)
    vi.mocked(api.rute).mockImplementation(() => new Promise(() => {}))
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
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <I18nProvider>
            <HomePage />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const card = screen.getByRole('alert')
    expect(card).toHaveTextContent(
      'Server sedang bermasalah. Coba lagi beberapa saat lagi.',
    )
    expect(card).toHaveClass('w-full', 'max-w-[372px]')
    expect(card).not.toHaveClass('mx-[15px]', 'mt-5')
    const wrapper = card.parentElement
    expect(wrapper).toHaveClass('flex', 'flex-1', 'items-center', 'justify-center')
    expect(wrapper?.parentElement).toHaveClass(
      'flex', 'min-h-0', 'flex-1', 'flex-col', 'overflow-y-auto', 'overscroll-none',
    )
    expect(wrapper?.parentElement?.parentElement).toHaveClass('min-h-0')
    expect(wrapper?.parentElement?.parentElement).not.toHaveClass('h-full')
    expect(card.closest('.h-dvh')).toHaveClass('overflow-hidden')
  })
})
