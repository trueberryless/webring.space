import { describe, expect, it } from 'vitest'
import { createRateLimit } from '~~/server/utils/rate-limit'

describe('createRateLimit', () => {
  it('allows each client a number of calls per window', () => {
    let time = 0
    const allow = createRateLimit(2, 100, () => time)
    expect([allow('a'), allow('a'), allow('a'), allow('b')]).toEqual([true, true, false, true])
    time = 100
    expect(allow('a')).toBe(true)
  })
})
