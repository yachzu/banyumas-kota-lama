import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useGeofence } from '../hooks/useGeofence'
import { I18nProvider } from '../i18n'
import { GeofenceToast } from './GeofenceToast'

vi.mock('../hooks/useGeofence', () => ({ useGeofence: vi.fn() }))
vi.mock('../utils/chime', () => ({ playChime: vi.fn() }))

function renderToast() {
  return render(
    <I18nProvider>
      <GeofenceToast />
    </I18nProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('GeofenceToast', () => {
  it('menampilkan kartu notifikasi saat memasuki geofence', () => {
    vi.mocked(useGeofence).mockReturnValue({ identifier: 'alun-alun', nama: 'Alun-Alun Banyumas' })
    renderToast()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Anda tiba di Alun-Alun Banyumas',
    )
  })

  it('tidak merender apa pun di luar geofence', () => {
    vi.mocked(useGeofence).mockReturnValue(null)
    renderToast()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('menghilangkan kartu setelah notifikasi selesai', async () => {
    vi.mocked(useGeofence).mockReturnValue({ identifier: 'alun-alun', nama: 'Alun-Alun Banyumas' })
    const { rerender } = renderToast()
    vi.mocked(useGeofence).mockReturnValue(null)
    act(() => rerender(
      <I18nProvider>
        <GeofenceToast />
      </I18nProvider>,
    ))
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })
})
