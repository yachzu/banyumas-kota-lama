import { StrictMode } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { ScanPage } from './ScanPage'

const qr = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  clear: vi.fn(),
}))

vi.mock('html5-qrcode', () => {
  class Html5Qrcode {
    start = qr.start
    stop = qr.stop
    clear = qr.clear
  }
  return { Html5Qrcode }
})

function LocationProbe() {
  const { pathname } = useLocation()
  return <span data-testid="location">{pathname}</span>
}

function renderScan(path = '/scan', strict = false) {
  const tree = (
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider>
        <LocationProbe />
        <Routes>
          <Route path="/home" element={<span>home</span>} />
          <Route path="/poi/:id" element={<span>detail</span>} />
        </Routes>
        <ScanPage />
      </I18nProvider>
    </MemoryRouter>
  )
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree)
}

beforeEach(() => {
  vi.clearAllMocks()
  qr.stop.mockResolvedValue(undefined)
  qr.start.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('ScanPage flow izin kamera', () => {
  it('menampilkan layar izin tanpa meminta kamera sebelum Lanjutkan ditekan', () => {
    renderScan()

    expect(screen.getByRole('heading', { name: 'Izinkan akses kamera' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lanjutkan' })).toBeInTheDocument()
    expect(qr.start).not.toHaveBeenCalled()
  })

  it('meminta izin setelah Lanjutkan lalu masuk mode scan', async () => {
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(qr.start).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Arahkan kamera ke kode QR.')).toBeInTheDocument()
  })

  it('tetap masuk mode scan saat StrictMode me-remount effect', async () => {
    renderScan('/scan', true)

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(await screen.findByText('Arahkan kamera ke kode QR.')).toBeInTheDocument()
    expect(qr.stop).not.toHaveBeenCalled()
  })

  it('menampilkan state ditolak saat izin kamera ditolak', async () => {
    qr.start.mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }))
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(await screen.findByRole('heading', { name: 'Akses kamera ditolak' })).toBeInTheDocument()
    expect(qr.clear).toHaveBeenCalled()
  })

  it('menampilkan state ditolak bila izin tidak direspons', async () => {
    vi.useFakeTimers()
    qr.start.mockReturnValue(new Promise(() => {}))
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))
    expect(screen.getByRole('button', { name: 'Menunggu izin…' })).toBeDisabled()

    await act(async () => {
      vi.advanceTimersByTime(15_000)
    })

    expect(screen.getByRole('heading', { name: 'Akses kamera ditolak' })).toBeInTheDocument()
  })

  it('tetap masuk mode scan bila izin diberikan setelah timeout', async () => {
    vi.useFakeTimers()
    let resolveStart: (() => void) | undefined
    qr.start.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveStart = resolve
      }),
    )
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))
    await act(async () => {
      vi.advanceTimersByTime(15_000)
    })
    expect(screen.getByRole('heading', { name: 'Akses kamera ditolak' })).toBeInTheDocument()

    await act(async () => {
      resolveStart?.()
    })

    expect(screen.getByText('Arahkan kamera ke kode QR.')).toBeInTheDocument()
    expect(qr.stop).not.toHaveBeenCalled()
  })

  it('membedakan error kamera non-izin dari izin ditolak', async () => {
    qr.start.mockRejectedValue(Object.assign(new Error('busy'), { name: 'NotReadableError' }))
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Terjadi kesalahan.')
    expect(screen.queryByRole('heading', { name: 'Akses kamera ditolak' })).not.toBeInTheDocument()
    expect(qr.clear).toHaveBeenCalled()
  })

  it('mengabaikan decode QR kedua saat navigasi pertama berjalan', async () => {
    let onSuccess: ((text: string) => void) | undefined
    qr.start.mockImplementation((_config, _options, success: (text: string) => void) => {
      onSuccess = success
      return Promise.resolve()
    })
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))
    await waitFor(() => expect(qr.start).toHaveBeenCalled())
    act(() => onSuccess?.('/poi/kota-lama-banyumas'))
    act(() => onSuccess?.('/poi/sumur-mas'))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/poi/kota-lama-banyumas'))
    expect(qr.stop).toHaveBeenCalledTimes(1)
  })

  it('menutup halaman scan menuju Beranda', async () => {
    renderScan('/scan?state=scan')

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/home'))
  })
})

describe('ScanPage preview dev-only', () => {
  it('menampilkan state menunggu izin', () => {
    renderScan('/scan?state=requesting')

    expect(screen.getByRole('button', { name: 'Menunggu izin…' })).toBeDisabled()
  })

  it('menampilkan state izin ditolak', () => {
    renderScan('/scan?state=denied')

    expect(screen.getByRole('heading', { name: 'Akses kamera ditolak' })).toBeInTheDocument()
  })

  it('menampilkan shell scan tanpa menyalakan kamera', () => {
    renderScan('/scan?state=scan')

    expect(screen.getByText('Arahkan kamera ke kode QR.')).toBeInTheDocument()
    expect(qr.start).not.toHaveBeenCalled()
  })
})
