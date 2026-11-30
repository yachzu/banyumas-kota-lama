import { beforeEach, describe, expect, it } from 'vitest'
import { getVisitorId } from './visitor'

describe('getVisitorId', () => {
  beforeEach(() => localStorage.clear())

  it('mengembalikan id yang stabil dan sesuai format visitor', () => {
    const first = getVisitorId()
    expect(getVisitorId()).toBe(first)
    expect(first).toMatch(/^[A-Za-z0-9][A-Za-z0-9-]{7,63}$/)
  })
})
