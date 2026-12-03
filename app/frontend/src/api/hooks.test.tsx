import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { ruteQuery, useRute } from './hooks'

vi.mock('./client', () => ({
  api: { rute: vi.fn(() => new Promise(() => {})) },
}))

afterEach(() => vi.mocked(api.rute).mockClear())

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
}

describe('useRute', () => {
  it('meny snap origin pada key dan argumen request', async () => {
    renderHook(() => useRute(['a', 'b'], { lat: -7.5210348, lng: 109.2945012 }), {
      wrapper,
    })

    await waitFor(() =>
      expect(api.rute).toHaveBeenCalledWith(['a', 'b'], { lat: -7.521, lng: 109.295 }),
    )
  })

  it('memberi key yang sama untuk origin dalam grid yang sama', () => {
    expect(ruteQuery(['a', 'b'], { lat: -7.5210348, lng: 109.2945012 }).queryKey).toEqual(
      ruteQuery(['a', 'b'], { lat: -7.5210391, lng: 109.2945031 }).queryKey,
    )
  })
})
