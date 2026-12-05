import { readLocal, writeLocal } from './storage'

const KEY = 'visitorId'

// Anonymous identity: no login in MVP, but likes must be per-device stable.
// ponytail: crypto.randomUUID needs a secure context; fallback covers plain http.
export function getVisitorId(): string {
  const saved = readLocal(KEY)
  if (saved) return saved
  const id = crypto.randomUUID?.() ?? `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  writeLocal(KEY, id)
  return id
}
