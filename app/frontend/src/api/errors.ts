export type ErrorKind = 'network' | 'server' | 'generic'

// One classifier so every page picks the same copy for the same failure.
export function errorKind(error: unknown): ErrorKind {
  if (!error) return 'generic'
  if (error instanceof TypeError) return 'network'
  const status = (error as { status?: number }).status
  if (status !== undefined) return status >= 500 ? 'server' : 'generic'
  if (/^HTTP 5\d\d/.test((error as Error).message ?? '')) return 'server'
  return 'generic'
}
