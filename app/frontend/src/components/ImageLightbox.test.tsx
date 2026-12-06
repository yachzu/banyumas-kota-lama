import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { ImageLightbox } from './ImageLightbox'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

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

  it('pinch yang dilepas tetap mempertahankan skala', () => {
    renderLightbox()
    const el = zoomable()
    pointer(el, 'pointerDown', 1, 100, 100)
    pointer(el, 'pointerDown', 2, 200, 100)
    pointer(el, 'pointerMove', 2, 300, 100)
    pointer(el, 'pointerUp', 1, 100, 100)
    pointer(el, 'pointerUp', 2, 300, 100)
    expect(el.style.transform).toContain('scale(2)')
  })

  it('tap di area kosong memanggil onClose', () => {
    const { onClose } = renderLightbox()
    fireEvent.click(screen.getByTestId('lightbox-stage'))
    expect(onClose).toHaveBeenCalled()
  })

  it('tap pada letterbox menutup, tap pada foto tidak', () => {
    const { onClose } = renderLightbox()
    const el = zoomable()
    const img = currentImage()!
    Object.defineProperty(img, 'naturalWidth', { value: 400 })
    Object.defineProperty(img, 'naturalHeight', { value: 200 })
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 400 } as DOMRect)

    fireEvent.click(img, { clientX: 200, clientY: 200 })
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(img, { clientX: 200, clientY: 20 })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Escape tetap bekerja saat fokus berada di luar dialog', () => {
    const { onClose } = renderLightbox()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })

  it('Shift+Tab dari dialog memutar fokus ke kontrol terakhir', () => {
    renderLightbox()
    const dialog = screen.getByRole('dialog')
    dialog.focus()
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Perbesar' })).toHaveFocus()
  })

  it('mengunci dan melepas scroll body', () => {
    const { unmount } = renderLightbox()
    expect(document.body.style.overflow).toBe('hidden')
    unmount()
    expect(document.body.style.overflow).toBe('')
  })

  it('pan dibatasi ukuran kotak', () => {
    renderLightbox()
    const el = zoomable()
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }))
    pointer(el, 'pointerDown', 1, 10, 10)
    pointer(el, 'pointerMove', 1, 5000, 10)
    expect(el.style.transform).toContain('translate(768px)')
  })

  it('pointercancel tidak mengganti foto', () => {
    renderLightbox()
    const el = zoomable()
    pointer(el, 'pointerDown', 1, 200, 100)
    pointer(el, 'pointerMove', 1, 100, 100)
    fireEvent.pointerCancel(el, { pointerId: 1, clientX: 100, clientY: 100 })
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('pinch saat sudah digeser menahan titik tengah', () => {
    renderLightbox()
    const el = zoomable()
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }))
    pointer(el, 'pointerDown', 1, 100, 100)
    pointer(el, 'pointerMove', 1, 200, 100)
    pointer(el, 'pointerUp', 1, 200, 100)
    expect(el.style.transform).toContain('translate(100px)')

    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: -200, top: -450, width: 1000, height: 1500 } as DOMRect)
    pointer(el, 'pointerDown', 2, 250, 300)
    pointer(el, 'pointerDown', 3, 350, 300)
    pointer(el, 'pointerMove', 3, 450, 300)
    expect(el.style.transform).toContain('translate(100px)')
  })

  it('mencegah native drag gambar', () => {
    renderLightbox()
    expect(fireEvent.dragStart(zoomable())).toBe(false)
  })

  it('memotong gambar yang di-zoom di area panggung', () => {
    renderLightbox()
    expect(screen.getByTestId('lightbox-stage').className).toContain('overflow-hidden')
  })

  it('menganimasikan foto berikutnya dari kanan', () => {
    renderLightbox()
    fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
    expect(screen.getByTestId('lightbox-slide')).toHaveAttribute('data-direction', 'next')
    expect(screen.getByTestId('lightbox-slide').className).toContain('animate-lightbox-next')
  })

  it('menganimasikan foto sebelumnya dari kiri', () => {
    renderLightbox({ initialIndex: 2 })
    fireEvent.click(screen.getByRole('button', { name: 'Foto sebelumnya' }))
    expect(screen.getByTestId('lightbox-slide')).toHaveAttribute('data-direction', 'prev')
    expect(screen.getByTestId('lightbox-slide').className).toContain('animate-lightbox-prev')
  })

  it('memuat foto tetangga lebih awal', () => {
    const srcs: string[] = []
    vi.stubGlobal(
      'Image',
      class {
        set src(value: string) {
          srcs.push(value)
        }
      },
    )
    renderLightbox()
    expect(srcs).toEqual(['/assets/poi/a/2-a.webp'])
    fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
    expect(srcs).toContain('/assets/poi/a/3-a.webp')
    expect(srcs).toContain('/assets/poi/a/1-a.webp')
  })

  it('tidak memuat tetangga di luar batas galeri', () => {
    const srcs: string[] = []
    vi.stubGlobal(
      'Image',
      class {
        set src(value: string) {
          srcs.push(value)
        }
      },
    )
    renderLightbox({ initialIndex: 2 })
    expect(screen.getByText('3 / 3')).toBeInTheDocument()
    expect(srcs).toEqual(['/assets/poi/a/2-a.webp'])
  })

  it('meneruskan tap gutter ke stage', () => {
    renderLightbox()
    expect(screen.getByTestId('lightbox-slide').className).toContain('pointer-events-none')
    expect(zoomable().className).toContain('pointer-events-auto')
  })

  it('tap area kosong header dan footer menutup dialog', () => {
    const { onClose } = renderLightbox()
    fireEvent.click(screen.getByTestId('lightbox-header'))
    fireEvent.click(screen.getByTestId('lightbox-footer'))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('mengunci html dan body lalu melepasnya', () => {
    const { unmount } = renderLightbox()
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(document.body.style.overflow).toBe('hidden')
    unmount()
    expect(document.documentElement.style.overflow).toBe('')
    expect(document.body.style.overflow).toBe('')
  })

  it('mengabaikan jari ketiga saat pinch', () => {
    renderLightbox({ initialIndex: 1 })
    const el = zoomable()
    pointer(el, 'pointerDown', 1, 100, 100)
    pointer(el, 'pointerDown', 2, 200, 100)
    pointer(el, 'pointerDown', 3, 300, 300)
    pointer(el, 'pointerMove', 3, 500, 300)
    pointer(el, 'pointerUp', 3, 500, 300)
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
  })

  it('mengembalikan fokus ke dialog saat fokus jatuh ke body', () => {
    renderLightbox()
    document.body.focus()
    fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
    expect(screen.getByRole('dialog')).toHaveFocus()
  })

  it('panah kiri dan kanan berpindah foto', () => {
    renderLightbox()
    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'ArrowLeft' })
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('galeri satu foto menonaktifkan kedua panah', () => {
    renderLightbox({ names: ['1-a'], initialIndex: 0 })
    expect(screen.getByText('1 / 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto sebelumnya' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Foto berikutnya' })).toBeDisabled()
  })

  it('klik setelah swipe tidak menutup dialog', () => {
    const { onClose } = renderLightbox()
    const el = zoomable()
    // A boundary swipe is a no-op, so the keyed slide wrapper does not remount
    // and the same surface node receives the click the browser emits.
    pointer(el, 'pointerDown', 1, 120, 100)
    pointer(el, 'pointerMove', 1, 200, 100)
    pointer(el, 'pointerUp', 1, 200, 100)
    fireEvent.click(el)
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('drag pendek tidak menutup dialog', () => {
    const { onClose } = renderLightbox()
    const el = zoomable()
    pointer(el, 'pointerDown', 1, 100, 100)
    pointer(el, 'pointerMove', 1, 130, 100)
    pointer(el, 'pointerUp', 1, 130, 100)
    fireEvent.click(el)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('mengumumkan counter ke pembaca layar', () => {
    renderLightbox()
    expect(screen.getByTestId('lightbox-counter')).toHaveAttribute('aria-live', 'polite')
  })
})
