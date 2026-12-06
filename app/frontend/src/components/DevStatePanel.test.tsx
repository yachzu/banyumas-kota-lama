import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { DevStatePanel } from './DevStatePanel'

function SearchProbe() {
  const location = useLocation()
  return <span data-testid="search">{location.search}</span>
}

function renderPanel(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <DevStatePanel />
      <SearchProbe />
    </MemoryRouter>,
  )
}

afterEach(cleanup)

describe('DevStatePanel', () => {
  it('menandai state halaman yang aktif', () => {
    renderPanel('/map?state=drawer')
    expect(screen.getByRole('button', { name: 'drawer' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'search' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('mengganti state tanpa menghapus parameter lain', () => {
    renderPanel('/map?state=drawer&poi=a')
    fireEvent.click(screen.getByRole('button', { name: 'empty' }))
    const search = screen.getByTestId('search').textContent ?? ''
    expect(search).toContain('state=empty')
    expect(search).toContain('poi=a')
  })

  it('tombol Normal menghapus state dan preview', () => {
    renderPanel('/home?preview=truncate')
    fireEvent.click(screen.getByRole('button', { name: 'Normal' }))
    expect(screen.getByTestId('search').textContent).not.toContain('preview')
  })

  it('menandai chip DEV saat ada state aktif', () => {
    renderPanel('/home?state=image-error')
    expect(screen.getByText('DEV').closest('summary')).toHaveAttribute('data-active', 'true')
  })

  it('tidak menampilkan state halaman pada rute tanpa pratinjau', () => {
    renderPanel('/poi/sumur-mas?state=network')
    expect(screen.queryByText('Page')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'network' })).toHaveAttribute('aria-pressed', 'true')
  })
})
