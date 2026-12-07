import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { useNarasi, usePOI, useRute, useWalkMatrix } from '../api/hooks'
import { useGeolocation } from '../hooks/useGeolocation'
import { I18nProvider } from '../i18n'
import { MapPage } from './MapPage'

const leaflet = vi.hoisted(() => {
  const markers: { latlng: [number, number]; handler?: () => void }[] = []
  const markerNodes: Record<string, unknown>[] = []
  const polylines: { options: Record<string, unknown> }[] = []
  const mapInstance: Record<string, unknown> = {}

  const chainable = () => {
    const node: Record<string, unknown> = {}
    for (const name of ['setView', 'addTo', 'on', 'bindPopup', 'getBounds', 'pad']) {
      node[name] = vi.fn(() => node)
    }
    node.clearLayers = vi.fn(() => {
      markers.length = 0
    })
    node.addLayer = vi.fn()
    node.remove = vi.fn()
    node.fitBounds = vi.fn()
    node.flyTo = vi.fn()
    node.getZoom = vi.fn(() => 17)
    node.getCenter = vi.fn(() => ({ lat: -7.521, lng: 109.2945 }))
    node.project = vi.fn(() => ({ x: 0, y: 0 }))
    node.unproject = vi.fn(() => ({ lat: 0, lng: 0 }))
    node.invalidateSize = vi.fn()
    const listeners: Record<string, (event: KeyboardEvent) => void> = {}
    const setAttribute = vi.fn()
    node.listeners = listeners
    node.setAttribute = setAttribute
    node.getElement = vi.fn(() => ({
      classList: { add: vi.fn(), remove: vi.fn(), toggle: vi.fn() },
      setAttribute,
      addEventListener: (name: string, handler: (event: KeyboardEvent) => void) => {
        listeners[name] = handler
      },
    }))
    node.attributionControl = { setPrefix: vi.fn() }
    return node
  }

  return { markers, markerNodes, polylines, mapInstance, chainable }
})

vi.mock('leaflet', () => {
  const api = {
    map: vi.fn(() => leaflet.mapInstance),
    tileLayer: vi.fn(() => leaflet.chainable()),
    layerGroup: vi.fn(() => leaflet.chainable()),
    latLngBounds: vi.fn(() => leaflet.chainable()),
    divIcon: vi.fn((options: unknown) => options),
    circleMarker: vi.fn(() => leaflet.chainable()),
    circle: vi.fn(() => leaflet.chainable()),
    polyline: vi.fn((_: unknown, options: Record<string, unknown>) => {
      const node = leaflet.chainable()
      leaflet.polylines.push({ options, node } as never)
      return node
    }),
    marker: vi.fn((latlng: [number, number]) => {
      const node = leaflet.chainable()
      node.latlng = latlng
      const pin = { classList: { toggle: vi.fn(), add: vi.fn(), remove: vi.fn() } }
      const badge = { textContent: '' }
      node.pin = pin
      node.badge = badge
      node.getElement = vi.fn(() => ({
        classList: { add: vi.fn(), remove: vi.fn(), toggle: vi.fn() },
        setAttribute: node.setAttribute,
        addEventListener: (name: string, handler: (event: KeyboardEvent) => void) => {
          (node.listeners as Record<string, unknown>)[name] = handler
        },
        querySelector: (selector: string) => {
          if (selector === '.map-pin') return pin
          if (selector === '.map-pin__badge') return badge
          return null
        },
      }))
      node.on = vi.fn((event: string, handler: () => void) => {
        if (event === 'click') {
          leaflet.markers.push({ latlng, handler })
        }
        if (event === 'add') {
          node.addHandler = handler
        }
        return node
      })
      leaflet.markerNodes.push(node)
      return node
    }),
  }
  Object.assign(leaflet.mapInstance, leaflet.chainable())
  return { default: api, ...api }
})

vi.mock('../api/hooks', () => ({
  usePOI: vi.fn(),
  useRute: vi.fn(),
  useNarasi: vi.fn(),
  useWalkMatrix: vi.fn(),
}))
vi.mock('../hooks/useGeolocation', () => ({ useGeolocation: vi.fn() }))

const kategori = { id: 1, nama: 'Kawasan Bersejarah' }
const poi = (identifier: string, nama: string, latitude: number, longitude: number) => ({
  id: identifier,
  identifier,
  nama,
  kategori,
  latitude,
  longitude,
  galeri_urls: [],
  metadata: {},
  like_count: 0,
  liked_by_me: false,
})
const pois = [
  poi('kota-lama-banyumas', 'Kota Lama Banyumas', -7.521, 109.2945),
  poi('sumur-mas', 'Sumur Mas', -7.5221, 109.2951),
  poi('taman-sari', 'Taman Sari', -7.5234, 109.2922),
]

function LocationProbe() {
  const { search } = useLocation()
  return <span data-testid="location">{search}</span>
}

function pageTree(entry = '/map') {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <I18nProvider>
          <LocationProbe />
          <MapPage />
        </I18nProvider>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

function renderPage(entry = '/map') {
  return render(pageTree(entry))
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  leaflet.markers.length = 0
  leaflet.markerNodes.length = 0
  leaflet.polylines.length = 0
  vi.mocked(usePOI).mockReturnValue({
    data: { data: pois },
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as never)
  vi.mocked(useRute).mockReturnValue({ data: undefined } as never)
  vi.mocked(useWalkMatrix).mockReturnValue({ data: undefined } as never)
  vi.mocked(useNarasi).mockReturnValue({
    data: { teks_narasi: 'Sejarah alun-alun.', audio_url: '/audio.mp3' },
  } as never)
  vi.mocked(useGeolocation).mockReturnValue({
    lat: -7.521,
    lng: 109.2945,
    accuracy: 8,
    retry: vi.fn(),
  } as never)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MapPage idle dan pencarian', () => {
  it('menampilkan tombol cari dan locate tanpa kolom pencarian', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Cari situs…' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Temukan lokasi saya' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Peta/ })).toHaveAttribute('href', '/map')
  })

  it('memusatkan /map bersih ke centroid POI, bukan konstanta lama', async () => {
    renderPage()
    await waitFor(() => {
      const setView = leaflet.mapInstance.setView as unknown as {
        mock: { calls: unknown[][] }
      }
      const last = setView.mock.calls.at(-1)
      expect(last?.[1]).toBe(16)
      expect(last?.[0] as [number, number]).toEqual([
        expect.closeTo(-7.52217, 4),
        expect.closeTo(109.29393, 4),
      ])
    })
  })

  it('membuka pill pencarian dan menyembunyikan tombol mengambang', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Cari situs…' }))
    expect(screen.getByRole('searchbox', { name: 'Cari situs…' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Temukan lokasi saya' })).not.toBeInTheDocument()
  })

  it('menutup pill lewat tombol tutup dan memunculkan tombol lagi', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Cari situs…' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }))
    await waitFor(() => expect(screen.queryByRole('searchbox')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Temukan lokasi saya' })).toBeInTheDocument()
  })

  it('menyaring marker sesuai kata kunci', () => {
    renderPage()
    expect(leaflet.markers).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Cari situs…' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sumur' } })
    expect(leaflet.markers).toHaveLength(1)
    expect(leaflet.markers[0].latlng).toEqual([-7.5221, 109.2951])
  })

  it('memberi tahu saat pencarian tidak menemukan situs', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Cari situs…' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    expect(screen.getByText('Tidak ada situs cocok')).toBeInTheDocument()
  })
})

describe('MapPage bottom drawer', () => {
  const openMarker = (index: number) => act(() => leaflet.markers[index].handler?.())

  it('membuka drawer berisi kategori, nama, audio, dan dua aksi', () => {
    renderPage()
    openMarker(1)
    const sheet = screen.getByRole('dialog', { name: 'Sumur Mas' })
    expect(within(sheet).getByText('Kawasan Bersejarah')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Putar audio' })).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Mulai perjalanan' })).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: 'Detail situs' })).toHaveAttribute(
      'href',
      '/poi/sumur-mas',
    )
  })

  it('tidak menampilkan label Rec untuk situs nearby', () => {
    renderPage()
    openMarker(0)
    const sheet = screen.getByRole('dialog', { name: 'Kota Lama Banyumas' })
    expect(within(sheet).queryByText('Rec.')).not.toBeInTheDocument()
  })

  it('menampilkan label Rec untuk situs rekomendasi', () => {
    const extra = poi('situs-tambahan', 'Situs Tambahan', -7.53, 109.31)
    vi.mocked(usePOI).mockReturnValue({
      data: { data: [...pois, extra] },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never)
    renderPage()
    openMarker(3)
    const sheet = screen.getByRole('dialog', { name: 'Situs Tambahan' })
    expect(within(sheet).getByText('Rec.')).toBeInTheDocument()
  })

  it("menutup drawer lewat tap di luar sheet", async () => {
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByTestId("map-scrim"))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("swipe pendek mengembalikan sheet, swipe panjang menutupnya", async () => {
    renderPage()
    openMarker(1)
    const sheet = screen.getByRole('dialog')
    // Drag from the photo area: the whole sheet is draggable, not just the handle.
    fireEvent.pointerDown(sheet, { clientY: 300, pointerId: 1 })
    fireEvent.pointerMove(sheet, { clientY: 340, pointerId: 1 })
    fireEvent.pointerUp(sheet, { clientY: 340, pointerId: 1 })
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.pointerDown(sheet, { clientY: 300, pointerId: 1 })
    fireEvent.pointerMove(sheet, { clientY: 460, pointerId: 1 })
    fireEvent.pointerUp(sheet, { clientY: 460, pointerId: 1 })
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("swipe yang dimulai dari link tidak menutup drawer", () => {
    renderPage()
    openMarker(1)
    const sheet = screen.getByRole('dialog')
    const detail = within(sheet).getByRole('link', { name: 'Detail situs' })
    fireEvent.pointerDown(detail, { clientY: 300, pointerId: 1 })
    fireEvent.pointerMove(detail, { clientY: 460, pointerId: 1 })
    fireEvent.pointerUp(detail, { clientY: 460, pointerId: 1 })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(detail).toHaveAttribute('href', '/poi/sumur-mas')
  })
})

describe('MapPage rute dan modal peringatan', () => {
  const openMarker = (index: number) => act(() => leaflet.markers[index].handler?.())

  it('membatasi jumlah identifier rute dari URL menjadi 10', () => {
    const ids = Array.from({ length: 12 }, (_, index) => `situs-${index}`)
    renderPage(`/map?poi=${ids.join(',')}`)
    expect(vi.mocked(useRute)).toHaveBeenLastCalledWith(ids.slice(0, 10), expect.anything())
  })

  it('memulai rute dari posisi pengguna, menutup drawer, lalu memunculkan bar rute', async () => {
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    expect(vi.mocked(useRute)).toHaveBeenLastCalledWith(['sumur-mas'], {
      lat: -7.521,
      lng: 109.2945,
    })
    expect(screen.getByRole('dialog')).toHaveClass('animate-sheet-out')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 })
    expect(screen.getByRole('group', { name: 'Sumur Mas' })).toBeInTheDocument()
  })

  it('membuka kembali drawer dari bar rute satu situs', async () => {
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    const bar = await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
    fireEvent.click(within(bar).getByRole('button', { name: /Sumur Mas/ }))
    expect(await screen.findByRole('dialog', { name: 'Sumur Mas' }, { timeout: 3000 })).toBeInTheDocument()
  })

  it('menyesuaikan peta agar pengguna, rute, dan situs terlihat', async () => {
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: { type: 'LineString', coordinates: [[109.2945, -7.521], [109.2951, -7.5221]] },
          distance_m: 120,
          duration_s: 96,
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
    expect(leaflet.polylines.length).toBeGreaterThan(0)
    await waitFor(() => expect(leaflet.mapInstance.fitBounds).toHaveBeenCalled(), { timeout: 3000 })
  })

  it('menampilkan modal rute saat izin lokasi ditolak', () => {
    vi.mocked(useGeolocation).mockReturnValue({ error: 'denied', retry: vi.fn() } as never)
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    expect(screen.getByRole('dialog', { name: 'Aku bisa jelasin...' })).toBeInTheDocument()
    expect(vi.mocked(useRute)).not.toHaveBeenCalledWith(['sumur-mas'], expect.anything())
  })

  it('menampilkan modal lokasi saat tombol locate ditekan tanpa izin', () => {
    vi.mocked(useGeolocation).mockReturnValue({ error: 'denied', retry: vi.fn() } as never)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Temukan lokasi saya' }))
    expect(screen.getByRole('dialog', { name: 'Oopsss... ada yang janggal' })).toBeInTheDocument()
  })

  it('memusatkan peta ke pengguna saat tombol locate ditekan', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Temukan lokasi saya' }))
    expect(leaflet.mapInstance.flyTo).toHaveBeenCalledWith([-7.521, 109.2945], 17)
  })

  it('menutup modal lewat scrim', async () => {
    vi.mocked(useGeolocation).mockReturnValue({ error: 'denied', retry: vi.fn() } as never)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Temukan lokasi saya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 })
  })

  it('menghapus rute saat sheet ditutup', async () => {
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: { type: 'LineString', coordinates: [[109.2945, -7.521], [109.2951, -7.5221]] },
          distance_m: 120,
          duration_s: 96,
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    const bar = await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
    const polyline = leaflet.polylines[0] as unknown as { node: { remove: () => void } }
    fireEvent.click(within(bar).getByRole('button', { name: 'Tutup rute' }))
    await waitFor(
      () => expect(screen.queryByRole('group', { name: 'Sumur Mas' })).not.toBeInTheDocument(),
      { timeout: 3000 },
    )
    await waitFor(() => expect(polyline.node.remove).toHaveBeenCalled(), { timeout: 3000 })
    await waitFor(
      () => expect(vi.mocked(useRute)).toHaveBeenLastCalledWith([], { lat: -7.521, lng: 109.2945 }),
      { timeout: 3000 },
    )
  })
})

describe('MapPage error data', () => {
  it('menampilkan kartu error dengan tombol coba lagi saat daftar situs gagal', () => {
    vi.mocked(usePOI).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      error: new TypeError('Failed to fetch'),
      refetch: vi.fn(),
    } as never)
    renderPage('/map')
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeInTheDocument()
  })
})

describe('MapPage drawer aksesibilitas', () => {
  it('modal, fokus awal di dialog, Escape menutup drawer', async () => {
    renderPage('/map?state=drawer')
    const sheet = screen.getByRole('dialog', { name: 'Kota Lama Banyumas' })
    expect(sheet).toHaveAttribute('aria-modal', 'true')
    await waitFor(() => expect(sheet).toHaveFocus())
    expect(within(sheet).queryByRole('button', { name: 'Tutup' })).not.toBeInTheDocument()

    fireEvent.keyDown(sheet, { key: 'Escape' })
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Kota Lama Banyumas' })).not.toBeInTheDocument(),
    )
  })

  it('memfokuskan dialog tanpa men-scroll area peta', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    try {
      renderPage('/map?state=drawer')
      await waitFor(() => expect(focus).toHaveBeenCalledWith({ preventScroll: true }))
    } finally {
      focus.mockRestore()
    }
  })

  it('mengembalikan fokus ke pemicu saat drawer ditutup', async () => {
    renderPage()
    const nav = screen.getByRole('link', { name: 'Beranda' })
    nav.focus()
    act(() => leaflet.markers[0].handler?.())
    const sheet = screen.getByRole('dialog', { name: 'Kota Lama Banyumas' })
    fireEvent.keyDown(sheet, { key: 'Escape' })
    await waitFor(() => expect(nav).toHaveFocus())
  })

  it('menjaga fokus Tab di dalam drawer', () => {
    renderPage('/map?state=drawer')
    const sheet = screen.getByRole('dialog', { name: 'Kota Lama Banyumas' })
    const audio = within(sheet).getByRole('button', { name: 'Putar audio' })
    const detail = within(sheet).getByRole('link', { name: 'Detail situs' })
    detail.focus()
    fireEvent.keyDown(sheet, { key: 'Tab' })
    expect(audio).toHaveFocus()
  })
})

describe('MapPage preview dev-only', () => {
  it('membuka state pencarian', () => {
    renderPage('/map?state=search')
    expect(screen.getByRole('searchbox')).toBeInTheDocument()
  })

  it('membuka drawer situs pertama', () => {
    renderPage('/map?state=drawer')
    expect(screen.getByRole('dialog', { name: 'Kota Lama Banyumas' })).toBeInTheDocument()
  })

  it('membuka drawer tanpa mode peek', () => {
    renderPage('/map?state=peek')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).not.toHaveAttribute('data-mode')
  })

  it('menampilkan notifikasi geofence', () => {
    renderPage('/map?state=notif')
    expect(screen.getByRole('status')).toHaveTextContent('Anda tiba di Kota Lama Banyumas')
  })

  it('menampilkan modal peringatan lokasi', () => {
    renderPage('/map?state=focused')
    expect(screen.getByRole('dialog', { name: 'Oopsss... ada yang janggal' })).toBeInTheDocument()
  })
})

describe('MapPage peta dan marker', () => {
  it('mematikan kontrol zoom bawaan dan prefix Leaflet', async () => {
    const L = (await import('leaflet')).default
    renderPage()
    expect(vi.mocked(L.map)).toHaveBeenCalledWith(expect.anything(), { zoomControl: false })
    expect(
      (leaflet.mapInstance.attributionControl as unknown as { setPrefix: ReturnType<typeof vi.fn> })
        .setPrefix,
    ).toHaveBeenCalledWith(false)
  })

  it('memakai pin dengan ujung bawah sebagai titik koordinat', async () => {
    const L = (await import('leaflet')).default
    renderPage()
    const pin = vi.mocked(L.divIcon).mock.calls
      .map(([options]) => options as { html: string; iconSize: number[]; iconAnchor: number[] })
      .find((options) => options.html.includes('map-pin'))
    expect(pin?.iconSize).toEqual([22, 32])
    expect(pin?.iconAnchor).toEqual([11, 32])
  })

  it('merotasi kerucut arah pengguna sesuai heading', async () => {
    const L = (await import('leaflet')).default
    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.521,
      lng: 109.2945,
      accuracy: 8,
      heading: 45,
      speed: 1.2,
      retry: vi.fn(),
    } as never)
    renderPage()
    const user = vi.mocked(L.divIcon).mock.calls
      .map(([options]) => options as { html: string })
      .find((options) => options.html.includes('user-marker'))
    expect(user?.html).toContain('rotate(45deg)')
  })

  it('menyembunyikan kerucut arah saat heading tidak tersedia', async () => {
    const L = (await import('leaflet')).default
    renderPage()
    const user = vi.mocked(L.divIcon).mock.calls
      .map(([options]) => options as { html: string })
      .find((options) => options.html.includes('user-marker'))
    expect(user?.html).not.toContain('user-marker-cone')
  })
})

describe('MapPage perilaku lapisan', () => {
  const openMarker = (index: number) => act(() => leaflet.markers[index].handler?.())

  it('menutup pencarian lewat tap di luar tidak meninggalkan filter', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Cari situs…' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    fireEvent.click(screen.getByTestId('map-scrim'))
    await waitFor(() => expect(screen.queryByRole('searchbox')).not.toBeInTheDocument())
    expect(screen.queryByText('Tidak ada situs cocok')).not.toBeInTheDocument()
    expect(leaflet.markers).toHaveLength(3)
  })

  it('meminta lokasi saat belum diminta, tanpa modal lokasi', () => {
    const request = vi.fn()
    vi.mocked(useGeolocation).mockReturnValue({ retry: vi.fn(), request, requested: false } as never)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Temukan lokasi saya' }))
    expect(request).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('menonaktifkan mulai perjalanan selama GPS masih mencari', () => {
    vi.mocked(useGeolocation).mockReturnValue({
      retry: vi.fn(),
      request: vi.fn(),
      requested: true,
    } as never)
    renderPage()
    openMarker(1)
    expect(screen.getByRole('button', { name: 'Mulai perjalanan' })).toBeDisabled()
  })

  it('Escape menutup modal lebih dulu, sheet tetap terbuka', async () => {
    vi.mocked(useGeolocation).mockReturnValue({ error: 'denied', retry: vi.fn() } as never)
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    expect(screen.getByRole('dialog', { name: 'Aku bisa jelasin...' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Aku bisa jelasin...' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('dialog', { name: 'Sumur Mas' })).toBeInTheDocument()
  })

  it('mem-pause audio saat sheet ditutup', async () => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Putar audio' }))
    fireEvent.click(screen.getByTestId('map-scrim'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 })
    await waitFor(() => expect(pause).toHaveBeenCalled(), { timeout: 3000 })
    pause.mockRestore()
  })

  it('menampilkan bar rute kategori dari URL dan bisa ditutup', async () => {
    renderPage('/map?poi=sumur-mas,taman-sari')
    const bar = screen.getByRole('group')
    expect(within(bar).getByRole('button', { name: 'Daftar situs rute' })).toHaveTextContent('0/2')
    expect(within(bar).getByText('Kawasan Bersejarah')).toBeInTheDocument()
    fireEvent.click(within(bar).getByRole('button', { name: 'Tutup rute' }))
    await waitFor(() => expect(screen.queryByRole('group')).not.toBeInTheDocument())
  })

  it('hanya menyesuaikan peta sekali walau GPS bergerak', async () => {
    const L = (await import('leaflet')).default
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: { type: 'LineString', coordinates: [[109.2945, -7.521], [109.2951, -7.5221]] },
          distance_m: 120,
          duration_s: 96,
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    const view = renderPage()
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
    await waitFor(() => expect(leaflet.mapInstance.fitBounds).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    })
    expect(vi.mocked(L.latLngBounds)).toHaveBeenCalledWith([
      [-7.521, 109.2945],
      [-7.5221, 109.2951],
    ])
    expect(leaflet.mapInstance.fitBounds).toHaveBeenCalledWith(expect.anything(), {
      paddingTopLeft: [24, 24],
      paddingBottomRight: [24, 140],
    })

    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.5201,
      lng: 109.2939,
      accuracy: 8,
      retry: vi.fn(),
    } as never)
    view.rerender(pageTree())
    expect(leaflet.mapInstance.fitBounds).toHaveBeenCalledTimes(1)
  })

  it('tidak lagi memakai mode peek pada drawer', () => {
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    expect(screen.getByRole('dialog')).not.toHaveAttribute('data-mode')
  })
})

describe('MapPage rute kategori dan fokus', () => {
  const openMarker = (index: number) => act(() => leaflet.markers[index].handler?.())

  it('mengirim origin pengguna dan urutan terdekat untuk rute kategori', () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    expect(vi.mocked(useRute)).toHaveBeenLastCalledWith(['kota-lama-banyumas', 'sumur-mas'], {
      lat: -7.521,
      lng: 109.2945,
    })
  })

  it('menampilkan locate tanpa search saat route bar kategori tampil', () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    expect(screen.getByRole('button', { name: 'Temukan lokasi saya' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cari situs…' })).not.toBeInTheDocument()
  })

  it('satu poi pada URL membuka drawer tanpa memulai rute', () => {
    renderPage('/map?poi=sumur-mas')
    expect(screen.getByRole('dialog', { name: 'Sumur Mas' })).toBeInTheDocument()
    expect(vi.mocked(useRute)).not.toHaveBeenCalledWith(['sumur-mas'], expect.anything())
  })

  it('melepas scrim saat rute dimulai dan peta bebas dipakai', async () => {
    renderPage()
    openMarker(1)
    expect(screen.getByTestId('map-scrim')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    await waitFor(() => expect(screen.queryByTestId('map-scrim')).not.toBeInTheDocument())
  })

  it('memberi badge angka pada pin rute kategori', () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    const badges = leaflet.markerNodes.map(
      (node) => (node as unknown as { badge: { textContent: string } }).badge.textContent,
    )
    expect(badges.filter(Boolean)).toEqual(['1', '2'])
  })

  it('menandai pin terpilih, terkunjungi, dan meredupkan sisanya', () => {
    localStorage.setItem('visited', JSON.stringify(['kota-lama-banyumas']))
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    const everOn = (name: string) =>
      new Set(
        leaflet.markerNodes
          .filter((node) =>
            (
              node as unknown as {
                pin: { classList: { toggle: { mock: { calls: unknown[][] } } } }
              }
            ).pin.classList.toggle.mock.calls.some(([toggle, on]) => toggle === name && on),
          )
          .map((node) => JSON.stringify((node as unknown as { latlng: unknown }).latlng)),
      )
    expect(everOn('map-pin--active').size).toBe(1)
    expect(everOn('map-pin--visited').size).toBe(1)
    expect(everOn('map-pin--muted').size).toBe(2)
  })

  it('memasang kembali state marker setelah marker dibangun ulang', async () => {
    localStorage.setItem('visited', JSON.stringify(['sumur-mas']))
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Cari situs…' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Sumur' } })
    await waitFor(() => {
      const latest = leaflet.markerNodes[leaflet.markerNodes.length - 1] as unknown as {
        pin: { classList: { toggle: { mock: { calls: unknown[][] } } } }
      }
      expect(latest.pin.classList.toggle).toHaveBeenCalledWith('map-pin--visited', true)
    })
  })

  it('membuka daftar situs dari tombol pill rute', () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    fireEvent.click(screen.getByRole('button', { name: 'Daftar situs rute' }))
    const bar = screen.getByRole('group')
    expect(within(bar).getAllByRole('listitem')).toHaveLength(2)
    expect(within(bar).getByRole('button', { name: 'Daftar situs rute' })).toHaveAttribute('aria-expanded', 'true')
  })
})

describe('MapPage preview rute', () => {
  it('menampilkan bar rute satu situs', () => {
    renderPage('/map?state=single-route')
    const bar = screen.getByRole('group')
    expect(within(bar).getByText('Kota Lama Banyumas')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('menampilkan bar rute kategori dengan pill progres', () => {
    renderPage('/map?state=route')
    const bar = screen.getByRole('group')
    expect(within(bar).getByRole('button', { name: 'Daftar situs rute' })).toHaveTextContent(
      '0/3',
    )
    expect(within(bar).queryByText(/situs$/)).not.toBeInTheDocument()
  })

  it('membuka daftar situs langsung pada preview route-list', () => {
    renderPage('/map?state=route-list')
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('menandai rute selesai pada preview route-done', () => {
    renderPage('/map?state=route-done')
    const bar = screen.getByRole('group')
    expect(within(bar).getByText('Selesai')).toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Daftar situs rute' })).toHaveTextContent(
      '3/3',
    )
  })
})

describe('MapPage rute selesai', () => {
  it('tidak menandai situs berikutnya saat semua situs terkunjungi', () => {
    renderPage('/map?state=route-done')
    fireEvent.click(screen.getByRole('button', { name: 'Daftar situs rute' }))
    const bar = screen.getByRole('group')
    expect(within(bar).getByText('Selesai')).toBeInTheDocument()
    expect(within(bar).queryByText('Berikutnya')).not.toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Daftar situs rute' })).toHaveTextContent('3/3')
  })
})

describe('MapPage daftar rute', () => {
  it('memakai centang untuk situs terkunjungi dan angka untuk sisanya', () => {
    localStorage.setItem('visited', JSON.stringify(['kota-lama-banyumas']))
    renderPage('/map?state=route-list')
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).queryByText('1')).not.toBeInTheDocument()
    expect(within(rows[1]).getByText('2')).toBeInTheDocument()
  })

  it('menampilkan jarak per situs di baris daftar', () => {
    renderPage('/map?state=route-list')
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).getByText(/\d+ m|\d+\.\d\d km/)).toBeInTheDocument()
  })

  it('menampilkan status selesai pada baris meta', () => {
    renderPage('/map?state=route-done')
    const bar = screen.getByRole('group')
    expect(within(bar).getByText('Kawasan Bersejarah')).toBeInTheDocument()
    expect(within(bar).getByText('Selesai')).toBeInTheDocument()
    expect(within(bar).queryByText('Rute selesai')).not.toBeInTheDocument()
  })
})

describe('MapPage drawer detail', () => {
  it('mengelompokkan kategori, judul, dan meta dalam satu blok dengan play di sampingnya', () => {
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    const sheet = screen.getByRole('dialog', { name: 'Sumur Mas' })
    const title = within(sheet).getByRole('heading', { name: 'Sumur Mas' })
    const group = title.parentElement as HTMLElement
    expect(within(group).getByText('Kawasan Bersejarah')).toBeInTheDocument()
    expect(group.className).toContain('gap-[5px]')
    const play = within(sheet).getByRole('button', { name: 'Putar audio' })
    expect(play.parentElement).toBe(group.parentElement)
  })

  it('meratakan narasi secara justified', () => {
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    const sheet = screen.getByRole('dialog')
    expect(within(sheet).getByText('Sejarah alun-alun.')).toHaveClass('text-justify')
  })
})

describe('MapPage marker gaya Google', () => {
  it('tidak lagi memasang popup Leaflet karena drawer sudah menampilkan situs', () => {
    renderPage()
    expect(leaflet.markerNodes.every((node) => {
      const bindPopup = (node as { bindPopup: { mock: { calls: unknown[] } } }).bindPopup
      return bindPopup.mock.calls.length === 0
    })).toBe(true)
  })

  it('membuka drawer lewat keyboard Enter pada marker', () => {
    renderPage()
    const node = leaflet.markerNodes[1] as unknown as {
      addHandler: () => void
      listeners: Record<string, (event: { key: string; preventDefault: () => void }) => void>
      setAttribute: { mock: { calls: unknown[][] } }
    }
    act(() => node.addHandler())
    expect(node.setAttribute).toHaveBeenCalledWith('role', 'button')
    act(() => node.listeners.keydown({ key: 'Enter', preventDefault: () => {} }))
    expect(screen.getByRole('dialog', { name: 'Sumur Mas' })).toBeInTheDocument()
  })
})

describe('MapPage jarak tempuh rute', () => {
  it('memakai jarak kumulatif sepanjang rute, bukan garis lurus', () => {
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: {
            type: 'LineString',
            coordinates: [
              [109.2945, -7.521],
              [109.2951, -7.5221],
              [109.2922, -7.5234],
            ],
          },
          distance_m: 400,
          duration_s: 320,
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    fireEvent.click(screen.getByRole('button', { name: 'Daftar situs rute' }))
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).getByText('0 m')).toBeInTheDocument()
    expect(within(rows[1]).getByText(/[1-9]\d{1,2} m/)).toBeInTheDocument()
  })

  it('memakai stop_distances_m dari backend untuk baris daftar', () => {
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: {
            type: 'LineString',
            coordinates: [
              [109.2945, -7.521],
              [109.2951, -7.5221],
              [109.2922, -7.5234],
            ],
          },
          distance_m: 1200,
          duration_s: 960,
          stop_distances_m: [300, 1200],
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    fireEvent.click(screen.getByRole('button', { name: 'Daftar situs rute' }))
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).getByText('300 m')).toBeInTheDocument()
    expect(within(rows[1]).getByText('1.20 km')).toBeInTheDocument()
  })
})

describe('MapPage gaya garis rute', () => {
  it('menggambar casing border lalu garis merah marker dengan ujung membulat', () => {
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: {
            type: 'LineString',
            coordinates: [
              [109.2945, -7.521],
              [109.2951, -7.5221],
            ],
          },
          distance_m: 120,
          duration_s: 96,
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    const layers = leaflet.polylines as unknown as {
      options: { color: string; weight: number; lineCap?: string; lineJoin?: string; className?: string }
    }[]
    expect(layers).toHaveLength(2)
    expect(layers[0].options).toMatchObject({
      color: '#D8DFDC',
      weight: 8,
      lineCap: 'round',
      lineJoin: 'round',
      className: 'route-casing',
    })
    expect(layers[1].options).toMatchObject({ color: '#EA4335', weight: 5, lineCap: 'round' })
  })
})

describe('MapPage akurasi dan bahasa', () => {
  it('menggambar lingkaran akurasi dinamis saat akurasi wajar', async () => {
    const L = (await import('leaflet')).default
    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.521,
      lng: 109.2945,
      accuracy: 30,
      retry: vi.fn(),
    } as never)
    renderPage()
    const calls = (
      vi.mocked(L.circle).mock.calls as unknown as [
        unknown,
        { className?: string; radius: number },
      ][]
    ).map(([, options]) => options)
    expect(calls[0].className).toBe('accuracy-ring')
    expect(calls[0].radius).toBe(30)
  })

  it('tidak menggambar lingkaran akurasi saat sudah sangat akurat', async () => {
    const L = (await import('leaflet')).default
    renderPage()
    expect(vi.mocked(L.circle)).not.toHaveBeenCalled()
  })

  it('menerjemahkan satuan menit mengikuti bahasa', () => {
    localStorage.setItem('langPreference', 'en')
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    expect(screen.getByText(/\d+ min/)).toBeInTheDocument()
    localStorage.removeItem('langPreference')
  })
})

describe('MapPage mode navigasi', () => {
  const openMarker = (index: number) => act(() => leaflet.markers[index].handler?.())
  const startJourney = async () => {
    openMarker(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    return screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
  }

  it('menampilkan locate saja saat route bar single tampil', async () => {
    renderPage()
    await startJourney()
    expect(screen.getByRole('button', { name: 'Temukan lokasi saya' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cari situs…' })).not.toBeInTheDocument()
  })

  it('menyembunyikan kedua tombol saat drawer dibuka di tengah rute', async () => {
    renderPage()
    const bar = await startJourney()
    fireEvent.click(within(bar).getByRole('button', { name: /Sumur Mas/ }))
    await screen.findByRole('dialog', { name: 'Sumur Mas' }, { timeout: 3000 })
    expect(screen.queryByRole('button', { name: 'Temukan lokasi saya' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cari situs…' })).not.toBeInTheDocument()
  })

  it('membuka drawer mode navigasi dari route bar tanpa tombol mulai perjalanan', async () => {
    renderPage()
    const bar = await startJourney()
    fireEvent.click(within(bar).getByRole('button', { name: /Sumur Mas/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Sumur Mas' }, { timeout: 3000 })
    expect(within(sheet).queryByRole('button', { name: 'Mulai perjalanan' })).not.toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: 'Detail situs' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('view=sumur-mas'), { timeout: 3000 })
  })

  it('menutup drawer saat navigasi kembali ke route bar dengan rute tetap', async () => {
    renderPage()
    const bar = await startJourney()
    fireEvent.click(within(bar).getByRole('button', { name: /Sumur Mas/ }))
    await screen.findByRole('dialog', { name: 'Sumur Mas' }, { timeout: 3000 })
    fireEvent.click(screen.getByTestId('map-scrim'))
    await waitFor(
      () => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      { timeout: 3000 },
    )
    expect(screen.getByRole('group', { name: 'Sumur Mas' })).toBeInTheDocument()
    expect(vi.mocked(useRute)).toHaveBeenLastCalledWith(['sumur-mas'], {
      lat: -7.521,
      lng: 109.2945,
    })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('route=1'), { timeout: 3000 })
    await waitFor(() =>
      expect(screen.getByTestId('location')).not.toHaveTextContent('view='),
    )
  })

  it('memulihkan bar rute dari deep link tanpa drawer', async () => {
    renderPage('/map?poi=sumur-mas&route=1')
    expect(await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('memulihkan drawer mode navigasi dari deep link', () => {
    renderPage('/map?poi=sumur-mas&route=1&drawer=1')
    const sheet = screen.getByRole('dialog', { name: 'Sumur Mas' })
    expect(within(sheet).queryByRole('button', { name: 'Mulai perjalanan' })).not.toBeInTheDocument()
  })

  it('mengakhiri rute lewat tombol silang bar', async () => {
    renderPage()
    const bar = await startJourney()
    fireEvent.click(within(bar).getByRole('button', { name: 'Tutup rute' }))
    await waitFor(
      () => expect(screen.queryByRole('group', { name: 'Sumur Mas' })).not.toBeInTheDocument(),
      { timeout: 3000 },
    )
    await waitFor(() => expect(screen.getByTestId('location')).not.toHaveTextContent('route=1'), { timeout: 3000 })
  })
})

describe('MapPage navigasi dan marker lain', () => {
  const startJourney = async () => {
    act(() => leaflet.markers[1].handler?.())
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    return screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
  }

  it('membuka situs lain saat navigasi tanpa membatalkan rute', async () => {
    renderPage()
    await startJourney()
    act(() => leaflet.markers[2].handler?.())
    const sheet = await screen.findByRole('dialog', { name: 'Taman Sari' }, { timeout: 3000 })
    expect(within(sheet).getByRole('button', { name: 'Ubah tujuan' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('view=taman-sari')
    expect(vi.mocked(useRute)).toHaveBeenLastCalledWith(['sumur-mas'], {
      lat: -7.521,
      lng: 109.2945,
    })
  })

  it('menutup drawer situs lain kembali ke bar rute tujuan lama', async () => {
    renderPage()
    await startJourney()
    act(() => leaflet.markers[2].handler?.())
    await screen.findByRole('dialog', { name: 'Taman Sari' }, { timeout: 3000 })
    fireEvent.click(screen.getByTestId('map-scrim'))
    await waitFor(
      () => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      { timeout: 3000 },
    )
    expect(await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })).toBeInTheDocument()
    expect(vi.mocked(useRute)).toHaveBeenLastCalledWith(['sumur-mas'], {
      lat: -7.521,
      lng: 109.2945,
    })
  })

  it('tidak menggeser peta saat drawer tujuan aktif dibuka dari bar', async () => {
    renderPage()
    const bar = await startJourney()
    ;(leaflet.mapInstance.setView as unknown as { mockClear: () => void }).mockClear()
    fireEvent.click(within(bar).getByRole('button', { name: /Sumur Mas/ }))
    await screen.findByRole('dialog', { name: 'Sumur Mas' }, { timeout: 3000 })
    expect(leaflet.mapInstance.setView).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Number),
      { animate: true },
    )
  })
})

describe('MapPage rute kategori dan drawer', () => {
  it('membuka drawer situs dari marker tanpa membatalkan rute kategori', async () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    act(() => leaflet.markers[2].handler?.())
    const sheet = await screen.findByRole('dialog', { name: 'Taman Sari' }, { timeout: 3000 })
    expect(within(sheet).getByRole('button', { name: 'Ubah tujuan' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('view=taman-sari')
    expect(screen.getByTestId('location')).toHaveTextContent('poi=kota-lama-banyumas%2Csumur-mas')
  })

  it('menutup drawer kembali ke bar rute kategori dengan rute utuh', async () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    act(() => leaflet.markers[2].handler?.())
    await screen.findByRole('dialog', { name: 'Taman Sari' }, { timeout: 3000 })
    fireEvent.click(screen.getByTestId('map-scrim'))
    await waitFor(
      () => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      { timeout: 3000 },
    )
    expect(screen.getByRole('group')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('location')).not.toHaveTextContent('view='), { timeout: 3000 })
  })

  it('membuka drawer situs berikutnya lewat badan bar multiple', async () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    const bar = screen.getByRole('group')
    fireEvent.click(within(bar).getByRole('button', { name: /Kota Lama Banyumas/ }))
    expect(await screen.findByRole('dialog', { name: 'Kota Lama Banyumas' }, { timeout: 3000 })).toBeInTheDocument()
  })

  it('membuka drawer situs dari daftar rute', async () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    fireEvent.click(screen.getByRole('button', { name: 'Daftar situs rute' }))
    const rows = screen.getAllByRole('listitem')
    fireEvent.click(within(rows[0]).getByRole('button'))
    expect(await screen.findByRole('dialog', undefined, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('view=')
  })
})

describe('MapPage fokus saat drawer terbuka', () => {
  it('memusatkan marker di area atas drawer setelah tinggi terukur', async () => {
    const height = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(500)
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    await waitFor(
      () =>
        expect(leaflet.mapInstance.unproject).toHaveBeenCalledWith(
          expect.objectContaining({ y: 250 }),
          17,
        ),
      { timeout: 3000 },
    )
    height.mockRestore()
  })

  it('tidak menggeser peta saat drawer dibuka dalam rute kategori', () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    act(() => leaflet.markers[2].handler?.())
    expect(leaflet.mapInstance.setView).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Number),
      { animate: true },
    )
  })

  it('tidak menggeser peta saat membuka situs lain dalam navigasi', async () => {
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
    ;(leaflet.mapInstance.setView as unknown as { mockClear: () => void }).mockClear()
    act(() => leaflet.markers[2].handler?.())
    await screen.findByRole('dialog', { name: 'Taman Sari' }, { timeout: 3000 })
    expect(leaflet.mapInstance.setView).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Number),
      { animate: true },
    )
  })
})

const mutedCoordinates = () =>
  new Set(
    leaflet.markerNodes
      .filter((node) =>
        (
          node as unknown as { pin: { classList: { toggle: { mock: { calls: unknown[][] } } } } }
        ).pin.classList.toggle.mock.calls.some(([name, on]) => name === 'map-pin--muted' && on),
      )
      .map((node) => JSON.stringify((node as unknown as { latlng: unknown }).latlng)),
  )

const KOTA_LAMA = JSON.stringify([-7.521, 109.2945])
const SUMUR_MAS = JSON.stringify([-7.5221, 109.2951])
const TAMAN_SARI = JSON.stringify([-7.5234, 109.2922])

describe('MapPage warna marker saat rute aktif', () => {
  it('merah hanya untuk tujuan pada rute satu situs', async () => {
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    fireEvent.click(screen.getByRole('button', { name: 'Mulai perjalanan' }))
    await screen.findByRole('group', { name: 'Sumur Mas' }, { timeout: 3000 })
    const muted = mutedCoordinates()
    expect(muted.has(SUMUR_MAS)).toBe(false)
    expect(muted.has(KOTA_LAMA)).toBe(true)
    expect(muted.has(TAMAN_SARI)).toBe(true)
  })

  it('netral hanya untuk situs di luar rute kategori', () => {
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    const muted = mutedCoordinates()
    expect(muted.has(SUMUR_MAS)).toBe(false)
    expect(muted.has(KOTA_LAMA)).toBe(false)
    expect(muted.has(TAMAN_SARI)).toBe(true)
  })
})

describe('MapPage fit rute kategori dari Beranda', () => {
  const routeData = {
    data: {
      data: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [109.2945, -7.521],
            [109.2951, -7.5221],
          ],
        },
        distance_m: 300,
        duration_s: 240,
        source: 'ors',
        fallback: false,
      },
    },
  }

  it('mem-fit rute kategori meski tidak ada drawer', async () => {
    vi.mocked(useRute).mockReturnValue(routeData as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    await waitFor(
      () =>
        expect(leaflet.mapInstance.fitBounds).toHaveBeenCalledWith(expect.anything(), {
          paddingTopLeft: [24, 24],
          paddingBottomRight: [24, 114],
        }),
      { timeout: 3000 },
    )
    expect(leaflet.mapInstance.fitBounds).toHaveBeenCalledTimes(1)
  })

  it('mem-fit preview rute kategori', async () => {
    vi.mocked(useRute).mockReturnValue(routeData as never)
    renderPage('/map?state=route')
    await waitFor(() => expect(leaflet.mapInstance.fitBounds).toHaveBeenCalled(), {
      timeout: 3000,
    })
  })

  it('memakai origin dari URL sebagai snapshot rute', async () => {
    vi.mocked(useRute).mockReturnValue(routeData as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas&origin=-7.5234,109.2922')
    await waitFor(
      () =>
        expect(vi.mocked(useRute)).toHaveBeenLastCalledWith(
          ['sumur-mas', 'kota-lama-banyumas'],
          { lat: -7.5234, lng: 109.2922 },
        ),
      { timeout: 3000 },
    )
  })

  it('mem-fit klaster situs tanpa memasukkan origin yang jauh', async () => {
    const L = (await import('leaflet')).default
    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.7,
      lng: 109.29,
      accuracy: 8,
      retry: vi.fn(),
    } as never)
    vi.mocked(useRute).mockReturnValue(routeData as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas&origin=-7.7,109.29')
    await waitFor(() => expect(leaflet.mapInstance.fitBounds).toHaveBeenCalled())
    const bounds = vi.mocked(L.latLngBounds).mock.calls.at(-1)?.[0] as number[][]
    expect(bounds.every(([lat]) => lat > -7.6)).toBe(true)
  })
})

describe('MapPage metrik dari matriks', () => {
  it('mereset origin rute saat query berubah tanpa remount', async () => {
    function Switch() {
      const navigate = useNavigate()
      return (
        <button type="button" onClick={() => navigate('/map?poi=taman-sari,sumur-mas&origin=-7.6,109.3')}>
          switch
        </button>
      )
    }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/map?poi=kota-lama-banyumas,sumur-mas&origin=-7.521,109.2945']}>
          <I18nProvider>
            <Switch />
            <MapPage />
          </I18nProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'switch' }))
    await waitFor(() => {
      expect(vi.mocked(useRute).mock.calls.at(-1)?.[1]).toEqual({ lat: -7.6, lng: 109.3 })
    })
  })

  it('memakai fallback haversine untuk sisa jarak saat rute gagal', async () => {
    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.5221,
      lng: 109.2951,
      accuracy: 8,
      retry: vi.fn(),
    } as never)
    vi.mocked(useWalkMatrix).mockReturnValue({
      data: {
        data: {
          pois: [
            { identifier: 'kota-lama-banyumas', distance_m: 10, duration_s: 8 },
            { identifier: 'sumur-mas', distance_m: 750, duration_s: 600 },
          ],
          matrix: {
            identifiers: ['kota-lama-banyumas', 'sumur-mas'],
            distance_m: [
              [0, 740],
              [740, 0],
            ],
            duration_s: [
              [0, 592],
              [592, 0],
            ],
          },
          source: 'ors',
        },
      },
    } as never)
    vi.mocked(useRute).mockReturnValue({ data: undefined, isError: true } as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas&origin=-7.521,109.2945')
    const bar = await screen.findByRole('group', { name: 'Kota Lama Banyumas' })
    expect(within(bar).getByText('≈0 m')).toBeInTheDocument()
    expect(within(bar).getAllByText('750 m')).toHaveLength(1)
  })

  it('memakai total matrix untuk route bar, bukan distance_m directions', async () => {
    vi.mocked(useWalkMatrix).mockReturnValue({
      data: {
        data: {
          pois: [
            { identifier: 'kota-lama-banyumas', distance_m: 10, duration_s: 8 },
            { identifier: 'sumur-mas', distance_m: 760, duration_s: 608 },
          ],
          matrix: {
            identifiers: ['kota-lama-banyumas', 'sumur-mas'],
            distance_m: [
              [0, 740],
              [740, 0],
            ],
            duration_s: [
              [0, 592],
              [592, 0],
            ],
          },
          source: 'ors',
        },
      },
    } as never)
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: {
            type: 'LineString',
            coordinates: [
              [109.2945, -7.521],
              [109.2951, -7.5221],
            ],
          },
          distance_m: 400,
          duration_s: 320,
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas&origin=-7.521,109.2945')
    const bar = await screen.findByRole('group', { name: 'Kota Lama Banyumas' })
    expect(within(bar).getAllByText('750 m').length).toBeGreaterThanOrEqual(2)
    expect(within(bar).getByText('10 mnt')).toBeInTheDocument()
    expect(within(bar).queryByText('400 m')).not.toBeInTheDocument()
  })

  it('memakai stop distance directions saat matrix fallback', async () => {
    vi.mocked(useWalkMatrix).mockReturnValue({
      data: {
        data: {
          pois: [
            { identifier: 'kota-lama-banyumas', distance_m: 10, duration_s: 8 },
            { identifier: 'sumur-mas', distance_m: 760, duration_s: 608 },
          ],
          matrix: {
            identifiers: ['kota-lama-banyumas', 'sumur-mas'],
            distance_m: [
              [0, 740],
              [740, 0],
            ],
            duration_s: [
              [0, 592],
              [592, 0],
            ],
          },
          source: 'straight',
        },
      },
    } as never)
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: {
            type: 'LineString',
            coordinates: [
              [109.2945, -7.521],
              [109.2951, -7.5221],
            ],
          },
          distance_m: 400,
          duration_s: 320,
          stop_distances_m: [100, 400],
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas&origin=-7.521,109.2945')
    const bar = await screen.findByRole('group', { name: 'Kota Lama Banyumas' })
    expect(within(bar).getByText('≈750 m')).toBeInTheDocument()
    expect(within(bar).getByText('100 m')).toBeInTheDocument()
    expect(within(bar).getByText('400 m')).toBeInTheDocument()
    expect(within(bar).queryByText('10 m')).not.toBeInTheDocument()
  })

  it('memakai origin snapshot rute, bukan posisi GPS yang bergerak', async () => {
    const snapshot = { lat: -7.521, lng: 109.2945 }
    const moved = { lat: -7.7, lng: 109.29 }
    vi.mocked(useGeolocation).mockReturnValue({
      ...moved,
      accuracy: 8,
      retry: vi.fn(),
    } as never)
    vi.mocked(useWalkMatrix).mockImplementation(((origin?: { lat: number; lng: number }) => {
      const far = origin?.lat === moved.lat && origin.lng === moved.lng
      return {
        data: {
          data: {
            pois: [
              { identifier: 'kota-lama-banyumas', distance_m: far ? 5000 : 10, duration_s: 8 },
              { identifier: 'sumur-mas', distance_m: far ? 5000 : 760, duration_s: 608 },
            ],
            matrix: {
              identifiers: ['kota-lama-banyumas', 'sumur-mas'],
              distance_m: [
                [0, far ? 0 : 740],
                [far ? 0 : 740, 0],
              ],
              duration_s: [
                [0, far ? 0 : 592],
                [far ? 0 : 592, 0],
              ],
            },
            source: 'ors',
          },
        },
      }
    }) as never)
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: {
            type: 'LineString',
            coordinates: [
              [109.2945, -7.521],
              [109.2951, -7.5221],
            ],
          },
          distance_m: 400,
          duration_s: 320,
          stop_distances_m: [100, 400],
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage(`/map?poi=sumur-mas,kota-lama-banyumas&origin=${snapshot.lat},${snapshot.lng}`)
    const bar = await screen.findByRole('group', { name: 'Kota Lama Banyumas' })
    expect(within(bar).getByText('750 m')).toBeInTheDocument()
    expect(within(bar).queryByText('5.00 km')).not.toBeInTheDocument()
  })

  it('menampilkan jarak dan waktu matriks tanpa ≈', () => {
    vi.mocked(useWalkMatrix).mockReturnValue({
      data: {
        data: {
          pois: [{ identifier: 'sumur-mas', distance_m: 760, duration_s: 600 }],
          source: 'ors',
        },
      },
    } as never)
    renderPage()
    act(() => leaflet.markers[1].handler?.())
    const sheet = screen.getByRole('dialog', { name: 'Sumur Mas' })
    expect(within(sheet).getByText('760 m')).toBeInTheDocument()
    expect(within(sheet).getByText('10 mnt')).toBeInTheDocument()
  })

  it('menjaga total route bar walau user sudah dekat akhir rute', () => {
    vi.mocked(useGeolocation).mockReturnValue({
      lat: -7.5234,
      lng: 109.2922,
      accuracy: 8,
      retry: vi.fn(),
    } as never)
    vi.mocked(useRute).mockReturnValue({
      data: {
        data: {
          geometry: {
            type: 'LineString',
            coordinates: [
              [109.2945, -7.521],
              [109.2951, -7.5221],
              [109.2922, -7.5234],
            ],
          },
          distance_m: 400,
          duration_s: 320,
          source: 'ors',
          fallback: false,
        },
      },
    } as never)
    renderPage('/map?poi=sumur-mas,kota-lama-banyumas')
    expect(screen.getByText('400 m')).toBeInTheDocument()
    expect(screen.getByText('5 mnt')).toBeInTheDocument()
  })
})
