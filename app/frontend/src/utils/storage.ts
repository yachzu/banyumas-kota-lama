// Storage is best-effort: private modes and quota limits can throw on access.
export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocal(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // ponytail: in-memory fallbacks handle the few flows that need this value.
  }
}
