const KEY = 'onboarded'

// ponytail: in-memory fallback keeps the session usable when storage is blocked.
let memoryOnboarded = false

export function isOnboarded(): boolean {
  if (memoryOnboarded) return true
  try {
    return localStorage.getItem(KEY) === 'true'
  } catch {
    return false
  }
}

export function markOnboarded() {
  try {
    localStorage.setItem(KEY, 'true')
  } catch {
    // Storage is best-effort; the in-memory flag covers this session.
    memoryOnboarded = true
  }
}
