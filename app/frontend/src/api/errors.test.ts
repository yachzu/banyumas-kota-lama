import { describe, expect, it } from 'vitest'
import { errorKind } from './errors'

describe('errorKind', () => {
  it('memetakan kegagalan jaringan ke network', () => {
    expect(errorKind(new TypeError('Failed to fetch'))).toBe('network')
  })

  it('memetakan status 5xx ke server', () => {
    expect(errorKind(Object.assign(new Error('HTTP 500'), { status: 500 }))).toBe('server')
    expect(errorKind(new Error('HTTP 503'))).toBe('server')
  })

  it('memetakan 4xx dan error tak dikenal ke generic', () => {
    expect(errorKind(Object.assign(new Error('HTTP 404'), { status: 404 }))).toBe('generic')
    expect(errorKind(new Error('invalid payload'))).toBe('generic')
    expect(errorKind(null)).toBe('generic')
  })
})
