import { beforeEach, describe, expect, it } from 'vitest'
import { getVisited, markVisited, subscribeVisits } from './visits'

describe('visits', () => {
  beforeEach(() => localStorage.clear())

  it('notifies subscribers when a visit is marked', () => {
    let calls = 0
    const unsubscribe = subscribeVisits(() => {
      calls++
    })

    markVisited('sumur-mas')
    expect(calls).toBe(1)
    expect(getVisited()).toEqual(['sumur-mas'])

    unsubscribe()
    markVisited('rumah-lengger')
    expect(calls).toBe(1)
  })
})
