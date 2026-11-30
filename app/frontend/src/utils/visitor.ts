const KEY = 'visitorId'

// Anonymous identity: no login in MVP, but likes must be per-device stable.
// ponytail: crypto.randomUUID needs a secure context; fallback covers plain http.
export function getVisitorId(): string {
  const saved = localStorage.getItem(KEY)
  if (saved) return saved
  const id = crypto.randomUUID?.() ?? `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  localStorage.setItem(KEY, id)
  return id
}
