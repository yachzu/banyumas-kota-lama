const KEY = 'onboarded'

export function isOnboarded(): boolean {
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
    // ponytail: private mode still works for this session; navigation continues.
  }
}
