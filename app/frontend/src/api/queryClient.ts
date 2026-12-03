import { QueryClient } from '@tanstack/react-query'

const MAX_RETRIES = 2

// ponytail: 4xx means asking again will not help; only network/5xx get retries.
export function shouldRetry(failureCount: number, error: unknown) {
  const status = (error as { status?: number }).status
  if (status !== undefined && status >= 400 && status < 500) return false
  return failureCount < MAX_RETRIES
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: shouldRetry,
    },
  },
})
