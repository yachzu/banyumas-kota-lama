const KEY = 'visited'

export function getVisited(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function markVisited(identifier: string): boolean {
  const visited = getVisited()
  if (visited.includes(identifier)) return false
  localStorage.setItem(KEY, JSON.stringify([...visited, identifier]))
  return true
}
