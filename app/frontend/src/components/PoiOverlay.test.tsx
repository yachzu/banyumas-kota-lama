import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PoiOverlay } from './PoiOverlay'

afterEach(cleanup)

describe('PoiOverlay', () => {
  it('memakai scrim gelap dengan teks putih', () => {
    render(
      <PoiOverlay className="flex flex-col gap-[5px]">
        <p>Kategori</p>
      </PoiOverlay>,
    )
    const overlay = screen.getByTestId('poi-overlay')
    expect(overlay.className).toContain('text-white')
    expect(overlay.className).toContain('rgba(0,0,0,0.75)')
    expect(overlay.className).toContain('flex flex-col gap-[5px]')
    expect(screen.getByText('Kategori')).toBeInTheDocument()
  })
})
