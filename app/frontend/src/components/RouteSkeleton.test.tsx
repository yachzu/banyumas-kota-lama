import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { I18nProvider } from '../i18n'
import { DetailSkeleton, MapSkeleton, ScanSkeleton } from './RouteSkeleton'

function renderSkeleton(node: ReactNode) {
  return render(
    <MemoryRouter>
      <I18nProvider>{node}</I18nProvider>
    </MemoryRouter>,
  )
}

afterEach(cleanup)

describe('RouteSkeleton', () => {
  it('menandai skeleton peta sebagai status memuat dan menyertakan navigasi', () => {
    renderSkeleton(<MapSkeleton />)
    expect(screen.getByRole('status', { name: 'Memuat…' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Beranda' })).toBeInTheDocument()
  })

  it('skeleton scan memakai layar kamera penuh tanpa navigasi', () => {
    renderSkeleton(<ScanSkeleton />)
    const status = screen.getByRole('status', { name: 'Memuat…' })
    expect(status).toHaveClass('bg-[#1C1C1C]')
    expect(screen.queryByRole('link', { name: 'Beranda' })).not.toBeInTheDocument()
  })

  it('skeleton detail memuat blok hero, audio, dan tab', () => {
    renderSkeleton(<DetailSkeleton />)
    expect(screen.getByTestId('detail-skeleton')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Beranda' })).toBeInTheDocument()
  })
})
