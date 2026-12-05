import { readLocal, writeLocal } from './storage'

const KEY = 'visited'
const listeners = new Set<() => void>()

export function subscribeVisits(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getVisited(): string[] {
  try {
    const value = JSON.parse(readLocal(KEY) || '[]')
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function markVisited(identifier: string): boolean {
  const visited = getVisited()
  if (visited.includes(identifier)) return false
  writeLocal(KEY, JSON.stringify([...visited, identifier]))
  listeners.forEach((listener) => listener())
  return true
}
