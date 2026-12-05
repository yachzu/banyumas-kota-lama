import { afterEach, describe, expect, it, vi } from 'vitest'
import { readLocal, writeLocal } from './storage'

afterEach(() => vi.restoreAllMocks())

describe('storage', () => {
  it('membaca dan menulis nilai', () => {
    localStorage.clear()
    writeLocal('key', 'value')
    expect(readLocal('key')).toBe('value')
  })

  it('tidak melempar saat localStorage diblokir', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readLocal('key')).toBeNull()
    expect(() => writeLocal('key', 'value')).not.toThrow()
  })
})
