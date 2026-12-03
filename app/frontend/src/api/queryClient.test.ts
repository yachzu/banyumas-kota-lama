import { describe, expect, it } from 'vitest'
import { shouldRetry } from './queryClient'

describe('shouldRetry', () => {
  it('tidak mengulang error 4xx termasuk 429', () => {
    expect(shouldRetry(0, Object.assign(new Error('429'), { status: 429 }))).toBe(false)
    expect(shouldRetry(0, Object.assign(new Error('404'), { status: 404 }))).toBe(false)
  })

  it('mengulang error jaringan atau 5xx maksimal dua kali', () => {
    expect(shouldRetry(0, new TypeError('network error'))).toBe(true)
    expect(shouldRetry(1, new Error('HTTP 500'))).toBe(true)
    expect(shouldRetry(2, new Error('HTTP 500'))).toBe(false)
  })
})
