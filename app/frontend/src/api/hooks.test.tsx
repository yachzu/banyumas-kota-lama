import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { usePOI } from './hooks'

vi.mock('./client', () => ({ api: { poi: vi.fn() } }))

describe('usePOI', () => {
  afterEach(() => vi.clearAllMocks())

  it('menahan data kategori sebelumnya saat query berikutnya belum selesai', async () => {
    let resolveFirst!: (value: unknown) => void
    vi.mocked(api.poi).mockImplementationOnce(
      () => new Promise((resolve) => { resolveFirst = resolve }) as never,
    )
    const client = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result, rerender } = renderHook(
      ({ id }: { id: number | undefined }) => usePOI(id),
      { initialProps: { id: undefined as number | undefined }, wrapper },
    )

    resolveFirst({ data: [{ identifier: 'first' }], meta: { total: 1 } })
    await waitFor(() => expect(result.current.data?.data[0].identifier).toBe('first'))

    vi.mocked(api.poi).mockImplementationOnce(() => new Promise(() => {}) as never)
    rerender({ id: 2 })

    expect(result.current.data?.data[0].identifier).toBe('first')
    expect(result.current.isPlaceholderData).toBe(true)
  })
})
