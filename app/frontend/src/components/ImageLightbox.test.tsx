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
})
