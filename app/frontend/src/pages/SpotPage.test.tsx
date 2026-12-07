import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { useKategori, usePOI, useWalkMatrix } from '../api/hooks'
import { useGeolocation } from '../hooks/useGeolocation'
import { I18nProvider } from '../i18n'
import { SpotPage } from './SpotPage'

vi.mock('../api/hooks', () => ({
  usePOI: vi.fn(),
  useKategori: vi.fn(),
  useWalkMatrix: vi.fn(),
}))
vi.mock('../hooks/useGeolocation', () => ({ useGeolocation: vi.fn() }))

const kategori = [
  { id: 1, nama: 'Bangunan Bersejarah' },
  { id: 2, nama: 'Tempat Ibadah' },
]
const poi = (identifier: string, nama: string, kategoriId: number) => ({
  id: identifier, identifier, nama,
  kategori: kategori.find((item) => item.id === kategoriId)!,
  latitude: -7.5, longitude: 109.3, galeri_urls: [], metadata: {},
  like_count: 0, liked_by_me: false,
})
const pois = [
  poi('kota-lama-banyumas', 'Kota Lama Banyumas', 1),
  poi('sumur-mas', 'Sumur Mas', 2),
  poi('taman-sari', 'Taman Sari', 1),
]

function LocationProbe() {
  const { search } = useLocation()
  return <span data-testid="location">{search}</span>
}

function renderPage(entry = '/spot') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <I18nProvider>
          <LocationProbe />
          <SpotPage />
        </I18nProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.mocked(usePOI).mockImplementation((kategoriId?: number) => ({
    data: { data: kategoriId ? pois.filter((poi) => poi.kategori.id === kategoriId) : pois },
    isPending: false, isError: false, error: null, refetch: vi.fn(),
  }) as never)
  vi.mocked(useKategori).mockReturnValue({
    data: { data: kategori }, isPending: false, isError: false, error: null, refetch: vi.fn(),
  } as never)
  vi.mocked(useGeolocation).mockReturnValue({ retry: vi.fn() } as never)
  vi.mocked(useWalkMatrix).mockReturnValue({ data: undefined } as never)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('SpotPage', () => {
  it('menampilkan header FigCraft tanpa judul dan hitungan', () => {
    renderPage()
    expect(screen.getByRole('searchbox', { name: 'Cari situs dan tempat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Semua' })).toHaveClass('bg-accent-soft')
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.queryByText(/situs$/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Sumur Mas/ })).toHaveAttribute('href', '/poi/sumur-mas')
  })

  it('menyaring menurut query dan tombol X mengosongkan query', () => {
    renderPage()
    expect(screen.queryByRole('button', { name: 'Hapus pencarian' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '  sumur  ' } })
    expect(screen.getByRole('link', { name: /Sumur Mas/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Taman Sari/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hapus pencarian' }))
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.getByRole('link', { name: /Taman Sari/ })).toBeInTheDocument()
  })

  it('meminta kategori ke server saat chip dipilih', () => {
    renderPage('/spot?kategori=abc')
    expect(screen.getByRole('button', { name: 'Semua' })).toHaveClass('bg-accent-soft')
    expect(vi.mocked(usePOI)).toHaveBeenCalledWith(undefined)

    fireEvent.click(screen.getByRole('button', { name: 'Tempat Ibadah' }))
    expect(screen.getByTestId('location')).toHaveTextContent('?kategori=2')
    expect(vi.mocked(usePOI)).toHaveBeenLastCalledWith(2)
    expect(screen.getByRole('link', { name: /Sumur Mas/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Kota Lama Banyumas/ })).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'taman' } })
    expect(screen.queryByRole('link', { name: /Sumur Mas/ })).not.toBeInTheDocument()
    expect(screen.getByText('Belum ada POI.')).toBeInTheDocument()

    cleanup()
    renderPage('/spot?kategori=2')
    expect(screen.getByRole('button', { name: 'Tempat Ibadah' })).toHaveClass('bg-accent-soft')
    expect(screen.getByRole('link', { name: /Sumur Mas/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Taman Sari/ })).not.toBeInTheDocument()
  })

  it('memakai urutan abjad bila geolokasi tidak tersedia', () => {
    renderPage()
    const cards = screen.getAllByRole('link', {
      name: /Kota Lama Banyumas|Sumur Mas|Taman Sari/,
    })
    expect(cards[0]).toHaveAccessibleName(/Kota Lama Banyumas/)
    expect(cards[1]).toHaveAccessibleName(/Sumur Mas/)
    expect(cards[2]).toHaveAccessibleName(/Taman Sari/)
  })

  it('menampilkan skeleton saat data masih dimuat', () => {
    vi.mocked(usePOI).mockReturnValue({
      data: undefined, isPending: true, isError: false, error: null, refetch: vi.fn(),
    } as never)
    renderPage()
    expect(screen.getByRole('searchbox', { name: 'Cari situs dan tempat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Semua' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Sumur Mas/ })).not.toBeInTheDocument()
    expect(screen.getByTestId('spot-skeleton')).toHaveAttribute('aria-hidden', 'true')
  })

  it('menampilkan skeleton chip saat kategori masih dimuat', () => {
    vi.mocked(useKategori).mockReturnValue({
      data: undefined, isPending: true, isError: false, error: null, refetch: vi.fn(),
    } as never)
    renderPage()
    expect(screen.getByRole('searchbox', { name: 'Cari situs dan tempat' })).toBeInTheDocument()
    expect(screen.getByTestId('spot-chip-skeleton')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('spot-chip-skeleton')).toHaveClass('gap-[10px]', 'px-[5px]')
    expect(screen.queryByRole('button', { name: 'Semua' })).not.toBeInTheDocument()
  })

  it('menampilkan error card dan tombol retry', () => {
    const refetchPoi = vi.fn()
    const refetchKategori = vi.fn()
    vi.mocked(usePOI).mockReturnValue({
      data: undefined, isPending: false, isError: true,
      error: Object.assign(new Error('gagal mengambil data POI'), { status: 500 }),
      refetch: refetchPoi,
    } as never)
    vi.mocked(useKategori).mockReturnValue({
      data: undefined, isPending: false, isError: true,
      error: Object.assign(new Error('gagal mengambil data POI'), { status: 500 }),
      refetch: refetchKategori,
    } as never)
    renderPage()
    expect(screen.getByRole('searchbox', { name: 'Cari situs dan tempat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Semua' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Uh oh, ada kesalahan...')
    expect(screen.getByRole('alert')).toHaveTextContent('Server sedang bermasalah. Coba lagi beberapa saat lagi.')
    const wrapper = screen.getByRole('alert').parentElement
    expect(wrapper).toHaveClass('flex-1', 'justify-center')
    expect(wrapper?.parentElement).toHaveClass('flex-col')
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(refetchPoi).toHaveBeenCalledOnce()
    expect(refetchKategori).toHaveBeenCalledOnce()
  })

  it('menandai chip aktif dan menampilkan label nonaktif sesuai FigCraft', () => {
    renderPage()
    const semua = screen.getByRole('button', { name: 'Semua' })
    const ibadah = screen.getByRole('button', { name: 'Tempat Ibadah' })
    expect(semua).toHaveAttribute('aria-pressed', 'true')
    expect(semua.parentElement).toHaveClass('gap-[10px]', 'px-[5px]', 'scrollbar-none')
    expect(semua).toHaveClass('bg-accent-soft', 'rounded-pill', 'h-[29px]', 'items-center', 'px-[10px]', 'text-[14px]', 'leading-[17px]')
    expect(ibadah).toHaveAttribute('aria-pressed', 'false')
    expect(ibadah).toHaveClass('bg-surface/20', 'text-on-primary-muted', 'rounded-pill', 'h-[29px]', 'items-center', 'px-[10px]', 'text-[14px]', 'leading-[17px]')
    expect(ibadah).not.toHaveClass('min-w-[100px]')
    expect(ibadah).not.toHaveClass('bg-surface')
    expect(ibadah).not.toHaveClass('bg-accent-soft')
    expect(ibadah).toHaveClass('rounded-pill')
  })

  it('menampilkan fade di kedua tepi baris chip', () => {
    renderPage()
    expect(screen.getByTestId('spot-chip-fade-left')).toBeInTheDocument()
    expect(screen.getByTestId('spot-chip-fade-right')).toBeInTheDocument()
  })

  it('menjaga header tetap di atas tanpa ikut scroll', () => {
    const { container } = renderPage()
    const header = container.querySelector('header')
    expect(header).not.toHaveClass('h-[124px]')
    expect(header).toHaveClass('absolute', 'top-0', 'z-20')
    expect(header).not.toHaveClass('sticky')
    expect(header).not.toHaveClass('shrink-0')
  })

  it('memakai app shell dengan scroll internal', () => {
    const { container } = renderPage()
    const root = container.querySelector('.h-dvh')
    expect(root).toHaveClass('overflow-hidden')
    const column = root?.firstElementChild
    expect(column).toHaveClass('min-h-0')
    expect(column).not.toHaveClass('h-full')
    const scroller = root?.querySelector('.overflow-y-auto')
    expect(scroller).toHaveClass('overscroll-none', 'min-h-0', 'pt-[124px]')
  })

  it('menampilkan pesan saat hasil pencarian kosong', () => {
    vi.mocked(usePOI).mockReturnValue({
      data: { data: [] }, isPending: false, isError: false, error: null, refetch: vi.fn(),
    } as never)
    renderPage()
    expect(screen.getByText('Belum ada POI.')).toBeInTheDocument()
  })

})
