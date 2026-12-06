import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { ImageLightbox } from './ImageLightbox'

afterEach(cleanup)

function renderLightbox(props: Partial<Parameters<typeof ImageLightbox>[0]> = {}) {
  const onClose = props.onClose ?? vi.fn()
  const result = render(
    <MemoryRouter>
      <I18nProvider>
        <ImageLightbox
          names={['1-a', '2-a', '3-a']}
          identifier="a"
          initialIndex={0}
          title="Situs A"
          {...props}
          onClose={onClose}
        />
      </I18nProvider>
    </MemoryRouter>,
  )
  return { ...result, onClose }
}

const currentImage = () => screen.getByTestId('lightbox-image').querySelector('img')
const zoomable = () => screen.getByTestId('lightbox-zoomable')
const pointer = (el: HTMLElement, type: 'pointerDown' | 'pointerMove' | 'pointerUp', pointerId: number, clientX: number, clientY: number) =>
  fireEvent[type](el, { pointerId, clientX, clientY })

describe('ImageLightbox', () => {
  it('membuka dialog dengan gambar ukuran penuh', () => {
    renderLightbox()
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
    expect(currentImage()).toHaveAttribute('src', '/assets/poi/a/1-a.webp')
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto sebelumnya' })).toBeDisabled()
  })

  it('pindah ke gambar berikutnya', () => {
    renderLightbox()
    fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    expect(currentImage()).toHaveAttribute('src', '/assets/poi/a/2-a.webp')
    expect(screen.getByRole('button', { name: 'Foto sebelumnya' })).toBeEnabled()
  })

  it('berhenti di gambar terakhir', () => {
    renderLightbox({ initialIndex: 2 })
    expect(screen.getByRole('button', { name: 'Foto berikutnya' })).toBeDisabled()
  })

  it('menutup lewat tombol close dan Escape', () => {
    const { onClose } = renderLightbox()
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('zoom lewat tombol, dibatasi 4x, dan reset saat pindah foto', () => {
    renderLightbox()
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }))
    expect(zoomable().style.transform).toContain('scale(2.5)')
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }))
    expect(zoomable().style.transform).toContain('scale(4)')
    fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
    expect(zoomable().style.transform).toContain('scale(1)')
  })

  it('double tap memperbesar lalu mengembalikan', () => {
    renderLightbox()
    const el = zoomable()
    const tap = () => {
      pointer(el, 'pointerDown', 1, 100, 100)
      pointer(el, 'pointerUp', 1, 100, 100)
    }
    tap()
    tap()
    expect(el.style.transform).toContain('scale(2.5)')
    tap()
    tap()
    expect(el.style.transform).toContain('scale(1)')
  })

  it('drag tidak menggeser gambar saat skala 1', () => {
    renderLightbox()
    const el = zoomable()
    pointer(el, 'pointerDown', 1, 10, 10)
    pointer(el, 'pointerMove', 1, 30, 10)
    pointer(el, 'pointerUp', 1, 30, 10)
    expect(el.style.transform).toContain('translate(0px)')
  })

  it('drag menggeser gambar saat zoom', () => {
    renderLightbox()
    const el = zoomable()
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }))
    pointer(el, 'pointerDown', 1, 100, 100)
    pointer(el, 'pointerMove', 1, 140, 100)
    pointer(el, 'pointerUp', 1, 140, 100)
    expect(el.style.transform).toContain('translate(40px)')
  })

  it('pinch memperbesar gambar', () => {
    renderLightbox()
    const el = zoomable()
    pointer(el, 'pointerDown', 1, 100, 100)
    pointer(el, 'pointerDown', 2, 200, 100)
    pointer(el, 'pointerMove', 2, 300, 100)
    expect(el.style.transform).toContain('scale(2)')
  })

  it('swipe horizontal mengganti foto saat skala 1', () => {
    renderLightbox()
    const el = zoomable()
    pointer(el, 'pointerDown', 1, 200, 100)
    pointer(el, 'pointerMove', 1, 120, 100)
    pointer(el, 'pointerUp', 1, 120, 100)
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
  })
})
