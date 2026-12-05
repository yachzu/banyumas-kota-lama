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

function renderScan() {
  return render(
    <MemoryRouter initialEntries={['/scan']}>
      <I18nProvider>
        <LocationProbe />
        <Routes>
          <Route path="/poi/:id" element={<span>detail</span>} />
        </Routes>
        <ScanPage />
      </I18nProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  qr.stop.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
})

describe('ScanPage', () => {
  it('membersihkan instance dan menandai izin kamera ditolak', async () => {
    qr.start.mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }))
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Nyalakan kamera' }))
    expect(await screen.findByText('Akses kamera ditolak')).toBeInTheDocument()
    expect(qr.clear).toHaveBeenCalled()
  })

  it('membedakan error kamera non-izin dari izin ditolak', async () => {
    qr.start.mockRejectedValue(Object.assign(new Error('busy'), { name: 'NotReadableError' }))
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Nyalakan kamera' }))
    expect(await screen.findByText('Terjadi kesalahan.')).toBeInTheDocument()
    expect(screen.queryByText('Akses kamera ditolak')).not.toBeInTheDocument()
    expect(qr.clear).toHaveBeenCalled()
  })

  it('mengabaikan klik start ganda saat kamera sedang menyala', async () => {
    let resolveStart: (() => void) | undefined
    qr.start.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve
        }),
    )
    renderScan()

    const button = screen.getByRole('button', { name: 'Nyalakan kamera' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(qr.start).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveStart?.()
    })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Matikan kamera' })).toBeInTheDocument())
  })

  it('mengabaikan decode QR kedua saat navigasi pertama berjalan', async () => {
    let onSuccess: ((text: string) => void) | undefined
    qr.start.mockImplementation((_config, _options, success: (text: string) => void) => {
      onSuccess = success
      return Promise.resolve()
    })
    renderScan()

    fireEvent.click(screen.getByRole('button', { name: 'Nyalakan kamera' }))
    await waitFor(() => expect(qr.start).toHaveBeenCalled())
    act(() => onSuccess?.('/poi/kota-lama-banyumas'))
    act(() => onSuccess?.('/poi/sumur-mas'))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/poi/kota-lama-banyumas'))
    expect(qr.stop).toHaveBeenCalledTimes(1)
  })
})
