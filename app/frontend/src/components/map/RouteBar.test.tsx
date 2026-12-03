import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { POI } from '../../api/types'
import { I18nProvider } from '../../i18n'
import { RouteBar } from './RouteBar'

const kategori = { id: 1, nama: 'Kawasan Bersejarah' }
const poi = (identifier: string, nama: string): POI => ({
  id: identifier,
  identifier,
  nama,
  kategori,
  latitude: -7.52,
  longitude: 109.29,
  galeri_urls: [],
  metadata: {},
  like_count: 0,
  liked_by_me: false,
})
const stops = [poi('a', 'Situs A'), poi('b', 'Situs B')]

function renderBar(overrides: Partial<Parameters<typeof RouteBar>[0]> = {}) {
  return render(
    <I18nProvider>
      <RouteBar
        poi={stops[0]}
        stops={stops}
        stopDistances={[0, 400]}
        distanceM={1200}
        durationS={900}
        expanded
        onToggleList={vi.fn()}
        onFocusStop={vi.fn()}
        onClose={vi.fn()}
        onClosed={vi.fn()}
        {...overrides}
      />
    </I18nProvider>,
  )
}

afterEach(cleanup)

describe('RouteBar', () => {
  it('menampilkan total tetap dan sisa jarak per situs di daftar', () => {
    renderBar()
    expect(screen.getByText('1.20 km')).toBeInTheDocument()
    expect(screen.getByText('15 mnt')).toBeInTheDocument()
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).getByText('0.00 km')).toBeInTheDocument()
    expect(within(rows[1]).getByText('0.40 km')).toBeInTheDocument()
  })

  it('menambahkan ≈ saat data berasal dari fallback', () => {
    renderBar({ estimate: true })
    expect(screen.getByText('≈1.20 km')).toBeInTheDocument()
    expect(screen.getByText('≈15 mnt')).toBeInTheDocument()
  })

  it('tetap me-mount daftar saat minimize agar transisi grid bisa berjalan', () => {
    const { container } = renderBar({ expanded: false })
    const list = container.querySelector('.route-list') as HTMLElement
    expect(list).toHaveAttribute('data-expanded', 'false')
    expect(list).toHaveAttribute('aria-hidden', 'true')
    expect(list.querySelectorAll('li')).toHaveLength(2)
    for (const button of list.querySelectorAll('button')) {
      expect(button).toHaveAttribute('tabindex', '-1')
    }
  })
})
