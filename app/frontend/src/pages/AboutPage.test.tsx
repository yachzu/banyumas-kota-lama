import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { I18nProvider } from '../i18n'
import { AboutPage } from './AboutPage'

function renderPage() {
  localStorage.clear()
  document.documentElement.dataset.theme = 'light'
  return render(
    <MemoryRouter>
      <I18nProvider>
        <AboutPage />
      </I18nProvider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.dataset.theme = 'light'
})

describe('AboutPage', () => {
  it('menampilkan judul dan kartu identitas aplikasi sesuai frame desain', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Tentang', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Banyumas Kota Lama')).toBeInTheDocument()
    expect(screen.getByText('Toponimi Digital & Jalur Warisan Budaya')).toBeInTheDocument()
    expect(
      screen.getByText(/Aplikasi ini merupakan bagian dari penelitian toponimi digital/),
    ).toBeInTheDocument()
  })

  it('membuka FAQ saat diklik dan menutupnya saat FAQ lain dipilih', () => {
    renderPage()
    const first = screen.getByRole('button', { name: /Bagaimana cara menggunakan peta\?/ })
    const firstAnswer =
      'Buka tab Peta untuk melihat seluruh situs sejarah. Ketuk marker untuk membuka ringkasan, lalu pilih halaman detail atau rute jalan kaki.'

    const answer = screen.getByText(firstAnswer)
    const panel = answer.closest('[aria-hidden]')

    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(panel).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('separator')).not.toBeInTheDocument()
    expect(first.querySelector('svg')?.getAttribute('class')).not.toContain('rotate-90')

    fireEvent.click(first)

    expect(first).toHaveAttribute('aria-expanded', 'true')
    expect(panel).toHaveAttribute('aria-hidden', 'false')
    expect(screen.getByRole('separator')).toBeInTheDocument()
    expect(first.querySelector('svg')?.getAttribute('class')).toContain('rotate-90')

    const second = screen.getByRole('button', { name: /Bagaimana cara memindai kode QR\?/ })
    fireEvent.click(second)

    expect(second).toHaveAttribute('aria-expanded', 'true')
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(panel).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getAllByRole('separator')).toHaveLength(1)
  })

  it('menampilkan chevron bahasa mengarah kanan seperti chevron FAQ', () => {
    renderPage()

    const trigger = screen.getByLabelText('Bahasa')
    const chevron = trigger.querySelector('svg')?.getAttribute('class')

    expect(chevron).toContain('lucide-chevron-right')
    expect(chevron).toContain('group-open:rotate-90')
  })

  it('menutup dropdown bahasa saat Escape ditekan', () => {
    renderPage()
    const menu = screen.getByLabelText('Bahasa').closest('details') as HTMLDetailsElement

    menu.open = true
    fireEvent.keyDown(screen.getByRole('button', { name: 'Tema' }), { key: 'Escape' })

    expect(menu.open).toBe(false)
  })

  it('menutup dropdown bahasa saat klik di luar menu', () => {
    renderPage()
    const menu = screen.getByLabelText('Bahasa').closest('details') as HTMLDetailsElement

    menu.open = true
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Tema' }))

    expect(menu.open).toBe(false)
  })

  it('mengganti tema lewat tombol di header', () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Tema' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('themePreference')).toBe('dark')
  })

  it('memutar ikon tema hanya setelah tombol ditekan', () => {
    renderPage()

    expect(document.querySelector('svg.lucide-sun')?.getAttribute('class')).not.toContain('animate-')

    fireEvent.click(screen.getByRole('button', { name: 'Tema' }))

    expect(document.querySelector('svg.lucide-moon')?.getAttribute('class')).toContain('animate-')
  })

  it('mengganti bahasa lewat dropdown tanpa meninggalkan halaman', () => {
    renderPage()

    fireEvent.click(screen.getByText('English'))

    expect(screen.getByRole('heading', { name: 'User guide' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /How do I use the map\?/ })).toBeInTheDocument()
    expect(screen.getByText('Digital Toponymy & Cultural Heritage Trail')).toBeInTheDocument()
    expect(screen.getByText('Banyumas Kota Lama')).toBeInTheDocument()
    expect(localStorage.getItem('langPreference')).toBe('en')
  })

  it('menampilkan tiga kartu cara kerja sesuai frame desain (placeholder sengaja diikuti)', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Cara kerja' })).toBeInTheDocument()
    expect(screen.getAllByText('Pindai kode QR')).toHaveLength(3)
    expect(screen.getAllByText('1')).toHaveLength(3)
    expect(
      screen.getAllByText('Arahkan kamera ke kode QR di situs untuk membuka halaman detailnya.'),
    ).toHaveLength(3)
  })
})
