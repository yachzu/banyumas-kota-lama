import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DesignOverlay } from './DesignOverlay'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  window.history.replaceState({}, '', '/')
})

describe('DesignOverlay', () => {
  it('tidak dirender di produksi meski ?design=1', () => {
    vi.stubEnv('DEV', false)
    window.history.replaceState({}, '', '/?design=1')
    render(<DesignOverlay />)
    expect(screen.queryByAltText('Design reference overlay')).not.toBeInTheDocument()
  })

  it('tetap tampil di development saat ?design=1', () => {
    vi.stubEnv('DEV', true)
    window.history.replaceState({}, '', '/?design=1')
    render(<DesignOverlay />)
    expect(screen.getByAltText('Design reference overlay')).toBeInTheDocument()
  })
})
