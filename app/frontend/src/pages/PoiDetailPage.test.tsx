import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLike, useNarasi, usePOI, usePOIDetail, useWalkMatrix } from '../api/hooks'
import type { POI } from '../api/types'
import { useGeolocation } from '../hooks/useGeolocation'
import { useRoutePreference } from '../hooks/useRoutePreference'
import { I18nProvider } from '../i18n'
import { getVisited } from '../utils/visits'
import { PoiDetailPage } from './PoiDetailPage'

vi.mock('../api/hooks', () => ({
  usePOIDetail: vi.fn(),
  usePOI: vi.fn(),
  useNarasi: vi.fn(),
  useLike: vi.fn(),
  useWalkMatrix: vi.fn(),
}))
vi.mock('../hooks/useGeolocation', () => ({ useGeolocation: vi.fn() }))
vi.mock('../hooks/useRoutePreference', () => ({ useRoutePreference: vi.fn() }))

const poi = {
  id: 'sumur-mas',
  identifier: 'sumur-mas',
  nama: 'Sumur Mas',
  kategori: { id: 1, nama: 'Kawasan Bersejarah' },
  latitude: -7.5221,
  longitude: 109.2951,
  galeri_urls: ['1-sumur-mas', '2-sumur-mas'],
  metadata: {},
  like_count: 3894,
  liked_by_me: false,
} satisfies POI

const otherPois: POI[] = ['AAA Situs', 'BBB Situs', 'CCC Situs'].map((nama, index) => ({
  ...poi,
  id: `other-${index}`,
  identifier: `other-${index}`,
  nama,
}))

function PathProbe() {
  const { pathname } = useLocation()
  return <span data-testid="path">{pathname}</span>
}

function renderPage(entries = ['/poi/sumur-mas'], index?: number) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={index}>
      <I18nProvider>
        <PathProbe />
        <Routes>
          <Route path="/poi/:identifier" element={<PoiDetailPage />} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(usePOIDetail).mockReturnValue({
    data: { data: poi },
    isLoading: false,
    isError: false,
  } as never)
  vi.mocked(usePOI).mockReturnValue({ data: { data: [...otherPois, poi] } } as never)
  vi.mocked(useNarasi).mockReturnValue({ data: undefined } as never)
  vi.mocked(useLike).mockReturnValue({ mutate: vi.fn(), isPending: false } as never)
  vi.mocked(useWalkMatrix).mockReturnValue({ data: undefined } as never)
  vi.mocked(useGeolocation).mockReturnValue({ retry: vi.fn() } as never)
  vi.mocked(useRoutePreference).mockReturnValue({ routeApp: 'app' } as never)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
})

describe('PoiDetailPage tombol kembali', () => {
  it('kembali ke beranda bila detail dibuka langsung dari QR', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Kembali' }))
    expect(screen.getByTestId('path')).toHaveTextContent('/home')
  })

  it('memakai riwayat bila halaman sebelumnya ada', () => {
    renderPage(['/spot', '/poi/sumur-mas'], 1)
    fireEvent.click(screen.getByRole('button', { name: 'Kembali' }))
    expect(screen.getByTestId('path')).toHaveTextContent('/spot')
  })
})

describe('PoiDetailPage galeri', () => {
  it('merender semua galeri_urls di tab Galeri', () => {
    renderPage()
    expect(screen.getByRole('img', { name: 'Sumur Mas — foto 1' })).toHaveAttribute(
      'src',
      '/assets/poi/sumur-mas/carousel-image/1-sumur-mas.webp',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Galeri' }))
    expect(screen.getByRole('img', { name: 'Sumur Mas 1' })).toHaveAttribute(
      'src',
      '/assets/poi/sumur-mas/thumbnails/1-sumur-mas.webp',
    )
    expect(screen.getByRole('img', { name: 'Sumur Mas 2' })).toHaveAttribute(
      'src',
      '/assets/poi/sumur-mas/thumbnails/2-sumur-mas.webp',
    )
  })

  it('menampilkan satu placeholder saat galeri kosong', () => {
    vi.mocked(usePOIDetail).mockReturnValue({
      data: { data: { ...poi, galeri_urls: [] } },
      isLoading: false,
      isError: false,
    } as never)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Galeri' }))
    const grid = screen.getByTestId('gallery-grid')
    expect(within(grid).getByRole('img', { name: 'Gambar tidak tersedia' })).toBeInTheDocument()
    expect(screen.queryAllByRole('img', { name: /Sumur Mas \d/ })).toHaveLength(0)
  })

  it('membuka lightbox saat thumbnail diketuk', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Galeri' }))
    fireEvent.click(screen.getAllByTestId('gallery-thumb')[1])
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('2 / 2')).toBeInTheDocument()
    expect(screen.getByTestId('lightbox-image').querySelector('img')).toHaveAttribute(
      'src',
      '/assets/poi/sumur-mas/2-sumur-mas.webp',
    )
  })

  it('lightbox menampilkan placeholder saat dev state image-error', () => {
    renderPage(['/poi/sumur-mas?state=image-error'])
    fireEvent.click(screen.getByRole('button', { name: 'Galeri' }))
    fireEvent.click(screen.getAllByTestId('gallery-thumb')[0])
    expect(within(screen.getByTestId('lightbox-image')).getByTestId('poi-image')).toHaveAttribute(
      'data-state',
      'error',
    )
  })
})

describe('PoiDetailPage kunjungan', () => {
  it('tidak menandai situs sebagai visited saat halaman dibuka', () => {
    renderPage()
    expect(getVisited()).toEqual([])
  })
})

describe('PoiDetailPage carousel', () => {
  it('memakai panel terang saat gambar gagal dipaksa dev state', () => {
    renderPage(['/poi/sumur-mas?state=image-error'])
    expect(screen.getByTestId('poi-overlay')).toHaveAttribute('data-tone', 'placeholder')
  })

  it('memakai scrim saat ada foto', () => {
    renderPage()
    expect(screen.getByTestId('poi-overlay')).toHaveAttribute('data-tone', 'photo')
  })

  it('menampilkan satu dot per gambar galeri', () => {
    renderPage()
    expect(screen.getAllByTestId('carousel-dot')).toHaveLength(2)
  })

  it('menampilkan placeholder saat galeri kosong', () => {
    vi.mocked(usePOIDetail).mockReturnValue({
      data: { data: { ...poi, galeri_urls: [] } },
      isLoading: false,
      isError: false,
    } as never)
    renderPage()
    expect(screen.queryAllByTestId('carousel-dot')).toHaveLength(0)
    expect(screen.getByRole('img', { name: 'Gambar tidak tersedia' })).toBeInTheDocument()
  })

  it('membatasi carousel maksimal lima gambar', () => {
    vi.mocked(usePOIDetail).mockReturnValue({
      data: {
        data: {
          ...poi,
          galeri_urls: [1, 2, 3, 4, 5, 6, 7].map((n) => `${n}-sumur-mas`),
        },
      },
      isLoading: false,
      isError: false,
    } as never)
    renderPage()
    expect(screen.getAllByTestId('carousel-dot')).toHaveLength(5)
  })

  it('mengganti gambar otomatis setiap lima detik', () => {
    vi.useFakeTimers()
    renderPage()
    expect(screen.getAllByTestId('carousel-dot')[0].className).toContain('bg-white/75')
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getAllByTestId('carousel-dot')[1].className).toContain('bg-white/75')
  })

  it('menjeda autoplay saat halaman tidak terlihat', () => {
    vi.useFakeTimers()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    renderPage()
    fireEvent(document, new Event('visibilitychange'))
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getAllByTestId('carousel-dot')[0].className).toContain('bg-white/75')
    hidden.mockRestore()
  })

  it('menjeda autoplay saat carousel di-hover lalu melanjutkannya', () => {
    vi.useFakeTimers()
    renderPage()
    const track = screen.getByTestId('carousel-track')
    fireEvent.mouseEnter(track)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getAllByTestId('carousel-dot')[0].className).toContain('bg-white/75')
    fireEvent.mouseLeave(track)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getAllByTestId('carousel-dot')[1].className).toContain('bg-white/75')
  })

  it('melompat dari clone kanan ke slide pertama', () => {
    renderPage()
    const track = screen.getByTestId('carousel-track')
    Object.defineProperty(track, 'clientWidth', { value: 100, configurable: true })
    track.scrollLeft = 300
    fireEvent.scroll(track)
    expect(screen.getAllByTestId('carousel-dot')[0].className).toContain('bg-white/75')
  })

  it('melompat setelah scroll berhenti lalu memulihkan snap', () => {
    vi.useFakeTimers()
    renderPage()
    const track = screen.getByTestId('carousel-track')
    Object.defineProperty(track, 'clientWidth', { value: 100, configurable: true })
    const scrollTo = vi.fn()
    track.scrollTo = scrollTo
    track.scrollLeft = 300
    fireEvent.scroll(track)
    act(() => {
      vi.advanceTimersByTime(120)
    })
    expect(scrollTo).toHaveBeenCalledWith({ left: 100, behavior: 'auto' })
    expect(track.style.scrollSnapType).toBe('none')
    act(() => {
      vi.advanceTimersByTime(50)
    })
    expect(track.style.scrollSnapType).toBe('')
  })
})

describe('PoiDetailPage metadata header', () => {
  it('menampilkan jarak, waktu, jumlah suka, dan label Rec', () => {
    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.52,
      lng: 109.29,
      retry: vi.fn(),
    } as never)
    vi.mocked(useWalkMatrix).mockReturnValue({
      data: {
        data: {
          source: 'ors',
          pois: [{ identifier: 'sumur-mas', distance_m: 5200, duration_s: 3720 }],
        },
      },
    } as never)
    renderPage()
    expect(screen.getByText('5.20 km')).toBeInTheDocument()
    expect(screen.getByText('62 mnt')).toBeInTheDocument()
    expect(screen.getByText('3894')).toBeInTheDocument()
    expect(screen.getByText('Rec.')).toBeInTheDocument()
  })

  it('tidak menampilkan Rec untuk situs terdekat', () => {
    vi.mocked(usePOI).mockReturnValue({
      data: { data: [poi, ...otherPois.map((item) => ({ ...item, nama: `Z${item.nama}` }))] },
    } as never)
    renderPage()
    expect(screen.queryByText('Rec.')).not.toBeInTheDocument()
  })

  it('memakai placeholder jarak saat lokasi tidak tersedia', () => {
    renderPage()
    expect(screen.getByText('- km')).toBeInTheDocument()
    expect(screen.getByText('3894')).toBeInTheDocument()
  })
})

describe('PoiDetailPage tab Lainnya', () => {
  it('merender metadata whitelist sebagai baris label dan nilai', () => {
    vi.mocked(usePOIDetail).mockReturnValue({
      data: { data: { ...poi, metadata: { tahun_dibangun: '1820', sumber: 'UNSOED' } } },
      isLoading: false,
      isError: false,
    } as never)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Lainnya' }))
    expect(screen.getByText('Nama situs')).toBeInTheDocument()
    expect(screen.getByText('Kategori')).toBeInTheDocument()
    expect(screen.getByText('Koordinat')).toBeInTheDocument()
    expect(screen.getByText('-7.522100, 109.295100')).toBeInTheDocument()
    expect(screen.getByText('Tahun dibangun')).toBeInTheDocument()
    expect(screen.getByText('1820')).toBeInTheDocument()
    expect(screen.getByText('Jumlah suka')).toBeInTheDocument()
    expect(screen.getByText('Jarak tempuh')).toBeInTheDocument()
    expect(screen.getAllByText('- km')).toHaveLength(2)
    expect(screen.getAllByText('- mnt')).toHaveLength(2)
    expect(screen.queryByText('UNSOED')).not.toBeInTheDocument()
  })
})

describe('PoiDetailPage bahasa', () => {
  it('menampilkan bahasa narasi yang diputar, bukan bahasa UI saat fallback', () => {
    localStorage.setItem('langPreference', 'en')
    vi.mocked(useNarasi).mockReturnValue({
      data: {
        bahasa: 'id',
        audio_url: '/assets/audio/sumur-mas/id.mp3',
        teks_narasi: 'narasi',
      },
    } as never)
    renderPage()
    expect(within(screen.getByLabelText('Audio guide')).getByText('ID')).toBeInTheDocument()
  })

  it('mengganti bahasa lewat dropdown audio', () => {
    vi.mocked(useNarasi).mockReturnValue({
      data: { audio_url: '/assets/audio/sumur-mas/id.mp3', teks_narasi: 'narasi' },
    } as never)
    renderPage()
    fireEvent.click(screen.getByLabelText('Audio guide'))
    fireEvent.click(screen.getByText('English'))
    expect(document.documentElement.lang).toBe('en')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Sumur Mas (Golden Spring)' }),
    ).toBeInTheDocument()
  })
})

describe('PoiDetailPage loading', () => {
  it('menampilkan skeleton halaman saat data situs dimuat', () => {
    vi.mocked(usePOIDetail).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    } as never)
    renderPage()
    expect(screen.getByTestId('detail-skeleton')).toBeInTheDocument()
  })
})

describe('PoiDetailPage error', () => {  it('menampilkan kartu error jaringan dengan tombol coba lagi', () => {
    const refetch = vi.fn()
    vi.mocked(usePOIDetail).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new TypeError('Failed to fetch'),
      refetch,
    } as never)
    renderPage()
    expect(
      screen.getByText('Gagal terhubung ke server. Periksa koneksi, lalu coba lagi.'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(refetch).toHaveBeenCalled()
  })

  it('menampilkan pesan tidak ditemukan untuk identifier yang tidak ada', () => {
    vi.mocked(usePOIDetail).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: Object.assign(new Error('HTTP 404'), { status: 404 }),
    } as never)
    renderPage()
    expect(screen.getByText('Situs tidak ditemukan.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Coba lagi' })).not.toBeInTheDocument()
  })
})

describe('PoiDetailPage audio', () => {
  it('menonaktifkan tombol putar saat audio tidak tersedia', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Audio belum tersedia' })).toBeDisabled()
    // The card stays in place so the layout does not jump.
    expect(screen.getByLabelText('Audio guide')).toBeInTheDocument()
  })

  it('menandai audio tidak tersedia ketika berkas gagal dimuat', () => {
    vi.mocked(useNarasi).mockReturnValue({
      data: { audio_url: '/assets/audio/sumur-mas/id.mp3', teks_narasi: 'narasi' },
    } as never)
    renderPage()
    expect(screen.getByRole('button', { name: 'Putar audio' })).toBeEnabled()
    fireEvent.error(document.querySelector('audio') as HTMLAudioElement)
    expect(screen.getByRole('button', { name: 'Audio belum tersedia' })).toBeDisabled()
  })

  it('menampilkan pesan dan tombol coba lagi saat narasi gagal', () => {
    const refetch = vi.fn()
    vi.mocked(useNarasi).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch,
    } as never)
    renderPage()
    expect(screen.getByText('Narasi belum tersedia')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(refetch).toHaveBeenCalled()
  })
})

describe('PoiDetailPage CTA', () => {
  it('menampilkan tombol mulai perjalanan dan tautan Google Maps', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Mulai perjalanan' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Buka di Google Maps/ })).toHaveAttribute(
      'href',
      expect.stringContaining('google.com/maps'),
    )
  })

  it('menyembunyikan tautan Google Maps bila rute sudah diarahkan ke sana', () => {
    vi.mocked(useRoutePreference).mockReturnValue({ routeApp: 'external' } as never)
    renderPage()
    expect(screen.queryByRole('link', { name: /Buka di Google Maps/ })).not.toBeInTheDocument()
  })

  it('hanya menampilkan CTA di tab Narasi', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Galeri' }))
    expect(screen.queryByRole('button', { name: 'Mulai perjalanan' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lainnya' }))
    expect(screen.queryByRole('button', { name: 'Mulai perjalanan' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Narasi' }))
    expect(screen.getByRole('button', { name: 'Mulai perjalanan' })).toBeInTheDocument()
  })
})
