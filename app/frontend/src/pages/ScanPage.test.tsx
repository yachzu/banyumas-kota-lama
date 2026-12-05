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

const permissions = vi.hoisted(() => ({
  query: vi.fn(),
}))

const torch = vi.hoisted(() => ({
  isSupported: vi.fn(),
  apply: vi.fn(),
}))

vi.mock('html5-qrcode', () => {
  class Html5Qrcode {
    start = qr.start
    stop = qr.stop
    clear = qr.clear
    getRunningTrackCameraCapabilities = () => ({ torchFeature: () => torch })
  }
  return { Html5Qrcode }
})

function LocationProbe() {
  const { pathname } = useLocation()
  return <span data-testid="location">{pathname}</span>
}

function renderScanAt(entries: string[], strict = false) {
  const tree = (
    <MemoryRouter initialEntries={entries}>
      <I18nProvider>
        <LocationProbe />
        <Routes>
          <Route path="/home" element={<span>home</span>} />
          <Route path="/about" element={<span>about</span>} />
          <Route path="/poi/:id" element={<span>detail</span>} />
        </Routes>
        <ScanPage />
      </I18nProvider>
    </MemoryRouter>
  )
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree)
}

function renderScan(path = '/scan', strict = false) {
  return renderScanAt([path], strict)
}

beforeEach(() => {
  vi.clearAllMocks()
  qr.stop.mockResolvedValue(undefined)
  qr.start.mockResolvedValue(undefined)
  torch.isSupported.mockReturnValue(true)
  torch.apply.mockResolvedValue(undefined)
  permissions.query.mockResolvedValue({ state: 'prompt' })
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query: permissions.query },
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('ScanPage pengecekan izin saat masuk', () => {
  it('menampilkan warning saat izin belum diputuskan', async () => {
    renderScan()

    expect(await screen.findByRole('heading', { name: 'Izinkan akses kamera' })).toBeInTheDocument()
    expect(qr.start).not.toHaveBeenCalled()
  })

  it('langsung scanning saat izin sudah granted', async () => {
    permissions.query.mockResolvedValue({ state: 'granted' })
    renderScan()

    expect(await screen.findByText('Arahkan kamera ke kode QR.')).toBeInTheDocument()
    expect(qr.start).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('heading', { name: 'Izinkan akses kamera' })).not.toBeInTheDocument()
  })

  it('langsung denied saat izin sudah ditolak', async () => {
    permissions.query.mockResolvedValue({ state: 'denied' })
    renderScan()

    expect(await screen.findByRole('heading', { name: 'Akses kamera ditolak' })).toBeInTheDocument()
    expect(qr.start).not.toHaveBeenCalled()
  })

  it('jatuh ke warning saat Permissions API tidak tersedia', async () => {
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: undefined })
    renderScan()

    expect(await screen.findByRole('heading', { name: 'Izinkan akses kamera' })).toBeInTheDocument()
  })

  it('jatuh ke warning saat query izin gagal', async () => {
    permissions.query.mockRejectedValue(new TypeError('camera unsupported'))
    renderScan()

    expect(await screen.findByRole('heading', { name: 'Izinkan akses kamera' })).toBeInTheDocument()
  })
})

describe('ScanPage flow izin manual', () => {
  it('meminta izin setelah Lanjutkan lalu masuk mode scan', async () => {
    renderScan()
    await screen.findByRole('heading', { name: 'Izinkan akses kamera' })

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(qr.start).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Arahkan kamera ke kode QR.')).toBeInTheDocument()
  })

  it('menampilkan denied saat izin diblokir lewat DOMException', async () => {
    qr.start.mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }))
    renderScan()
    await screen.findByRole('heading', { name: 'Izinkan akses kamera' })

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(await screen.findByRole('heading', { name: 'Akses kamera ditolak' })).toBeInTheDocument()
    expect(qr.clear).toHaveBeenCalled()
  })

  it('menampilkan denied saat library melempar error izin berupa string', async () => {
    qr.start.mockRejectedValue(
      'Error getting userMedia, error = NotAllowedError: Permission denied',
    )
    renderScan()
    await screen.findByRole('heading', { name: 'Izinkan akses kamera' })

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(await screen.findByRole('heading', { name: 'Akses kamera ditolak' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('menampilkan state ditolak bila izin tidak direspons', async () => {
    vi.useFakeTimers()
    qr.start.mockReturnValue(new Promise(() => {}))
    renderScan()
    await act(async () => {})
    expect(screen.getByRole('button', { name: 'Lanjutkan' })).toBeInTheDocument()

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
    await act(async () => {})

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
    await screen.findByRole('heading', { name: 'Izinkan akses kamera' })

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Terjadi kesalahan.')
    expect(screen.queryByRole('heading', { name: 'Akses kamera ditolak' })).not.toBeInTheDocument()
    expect(qr.clear).toHaveBeenCalled()
  })

  it('menampilkan error kamera saat auto-start gagal bukan karena izin', async () => {
    permissions.query.mockResolvedValue({ state: 'granted' })
    qr.start.mockRejectedValue(Object.assign(new Error('busy'), { name: 'NotReadableError' }))
    renderScan()

    expect(await screen.findByRole('alert')).toHaveTextContent('Terjadi kesalahan.')
    expect(screen.getByRole('button', { name: 'Tutup' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Izinkan akses kamera' })).not.toBeInTheDocument()
  })
})

describe('ScanPage StrictMode', () => {
  it('hanya memulai kamera sekali saat izin granted', async () => {
    permissions.query.mockResolvedValue({ state: 'granted' })
    renderScan('/scan', true)

    expect(await screen.findByText('Arahkan kamera ke kode QR.')).toBeInTheDocument()
    expect(qr.start).toHaveBeenCalledTimes(1)
    expect(qr.stop).not.toHaveBeenCalled()
  })
})

describe('ScanPage navigasi', () => {
  it('mengabaikan decode QR kedua saat navigasi pertama berjalan', async () => {
    permissions.query.mockResolvedValue({ state: 'granted' })
    let onSuccess: ((text: string) => void) | undefined
    qr.start.mockImplementation((_config, _options, success: (text: string) => void) => {
      onSuccess = success
      return Promise.resolve()
    })
    renderScan()
    await waitFor(() => expect(onSuccess).toBeDefined())

    act(() => onSuccess?.('/poi/kota-lama-banyumas'))
    act(() => onSuccess?.('/poi/sumur-mas'))

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/poi/kota-lama-banyumas'),
    )
    expect(qr.stop).toHaveBeenCalledTimes(1)
  })

  it('kembali ke halaman sebelumnya saat close', async () => {
    renderScanAt(['/about', '/scan'])
    await screen.findByRole('heading', { name: 'Izinkan akses kamera' })

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/about'))
  })

  it('jatuh ke Beranda saat tidak ada riwayat navigasi', async () => {
    renderScan()
    await screen.findByRole('heading', { name: 'Izinkan akses kamera' })

    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/home'))
  })
})

describe('ScanPage senter', () => {
  it('menyalakan dan mematikan senter lewat track kamera', async () => {
    permissions.query.mockResolvedValue({ state: 'granted' })
    renderScan()

    const button = await screen.findByRole('button', { name: 'Senter' })
    await waitFor(() => expect(button).toBeEnabled())
    expect(button).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(button)
    await waitFor(() => expect(torch.apply).toHaveBeenLastCalledWith(true))
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'))

    fireEvent.click(button)
    await waitFor(() => expect(torch.apply).toHaveBeenLastCalledWith(false))
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'false'))
  })

  it('menonaktifkan senter saat tidak ada kamera', () => {
    renderScan('/scan?state=scan')

    expect(screen.getByRole('button', { name: 'Senter' })).toBeDisabled()
  })

  it('menonaktifkan senter saat track tidak mendukung torch', async () => {
    torch.isSupported.mockReturnValue(false)
    permissions.query.mockResolvedValue({ state: 'granted' })
    renderScan()

    const button = await screen.findByRole('button', { name: 'Senter' })
    await waitFor(() => expect(torch.isSupported).toHaveBeenCalled())
    expect(button).toBeDisabled()
  })
})

describe('ScanPage preview dev-only', () => {
  it('menampilkan state menunggu izin tanpa cek permission', () => {
    renderScan('/scan?state=requesting')

    expect(screen.getByRole('button', { name: 'Menunggu izin…' })).toBeDisabled()
    expect(permissions.query).not.toHaveBeenCalled()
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
