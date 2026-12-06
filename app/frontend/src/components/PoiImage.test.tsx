import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { PoiImage } from './PoiImage'

function renderImage(props: Partial<Parameters<typeof PoiImage>[0]> = {}, entry = '/') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <I18nProvider>
        <PoiImage identifier="sumur-mas" basename="1-sumur-mas" variant="thumb" alt="Sumur Mas 1" {...props} />
      </I18nProvider>
    </MemoryRouter>,
  )
}

const wrapper = (container: HTMLElement) => container.querySelector('[data-testid="poi-image"]')

describe('PoiImage', () => {
  it('memakai path per varian', () => {
    const { container } = renderImage({ variant: 'hero' })
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      '/assets/poi/sumur-mas/carousel-image/1-sumur-mas.webp',
    )
  })

  it('menampilkan skeleton sampai gambar selesai dimuat', () => {
    const { container } = renderImage()
    expect(wrapper(container)).toHaveAttribute('data-state', 'loading')
    fireEvent.load(container.querySelector('img')!)
    expect(wrapper(container)).toHaveAttribute('data-state', 'loaded')
  })

  it('tidak menimpa posisi dari pemanggil', () => {
    const { container } = renderImage({ className: 'absolute inset-0' })
    const outer = wrapper(container)!
    expect(outer.className).toContain('absolute')
    expect(outer.className).not.toContain('relative')
    expect(outer.firstElementChild!.className).toContain('relative')
  })

  it('memakai fill dari pemanggil untuk state rusak', () => {
    const { container } = renderImage({ className: 'absolute inset-0', fill: 'bg-surface' })
    const outer = wrapper(container)!
    expect(outer.className).toContain('bg-surface')
    expect(outer.className).not.toContain('bg-surface-raised')
  })

  it('menampilkan placeholder rusak saat gambar gagal', () => {
    const onError = vi.fn()
    const { container } = renderImage({ onError })
    fireEvent.error(container.querySelector('img')!)
    expect(wrapper(container)).toHaveAttribute('data-state', 'error')
    expect(screen.getByRole('img', { name: 'Gambar tidak tersedia' })).toBeInTheDocument()
    expect(onError).toHaveBeenCalled()
  })

  it('langsung rusak kalau tidak ada basename', () => {
    const { container } = renderImage({ basename: '' })
    expect(wrapper(container)).toHaveAttribute('data-state', 'error')
    expect(container.querySelector('img')).toBeNull()
  })

  it('mengikuti dev state ?state=image-error', () => {
    const { container } = renderImage({}, '/?state=image-error')
    expect(wrapper(container)).toHaveAttribute('data-state', 'error')
  })

  it('mengikuti dev state ?state=image-loading', () => {
    const { container } = renderImage({}, '/?state=image-loading')
    fireEvent.load(container.querySelector('img')!)
    expect(wrapper(container)).toHaveAttribute('data-state', 'loading')
  })

  it('memakai object-contain saat diminta', () => {
    const { container } = renderImage({ fit: 'contain' })
    expect(container.querySelector('img')!.className).toContain('object-contain')
    expect(container.querySelector('img')!.className).not.toContain('object-cover')
  })
})
