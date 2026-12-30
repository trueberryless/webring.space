import { describe, expect, it, vi } from 'vitest'
import { createCache } from '~~/server/utils/cache'

describe('createCache', () => {
  it('shares one load until the entry expires', async () => {
    let time = 0
    const cache = createCache<number>(100, () => time)
    const load = vi.fn(async () => time)
    await Promise.all([cache.get('a', load), cache.get('a', load)])
    expect(load).toHaveBeenCalledTimes(1)
    time = 150
    expect(await cache.get('a', load)).toBe(150)
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('loads again when asked for fresh data or after clearing', async () => {
    const cache = createCache<string>(1000)
    const load = vi.fn(async () => 'x')
    await cache.get('a', load)
    await cache.get('a', load, true)
    cache.clear()
    await cache.get('a', load)
    expect(load).toHaveBeenCalledTimes(3)
  })

  it('removes expired entries', async () => {
    let time = 0
    const cache = createCache<string>(100, () => time)
    await cache.get('a', async () => 'a')
    time = 50
    await cache.get('b', async () => 'b')
    await cache.get('a', async () => 'a', true)
    time = 150
    await cache.get('c', async () => 'c')
    expect(cache.size()).toBe(1)
  })

  it('forgets failed loads so the next call tries again', async () => {
    const cache = createCache<string>(1000)
    await expect(cache.get('a', () => Promise.reject(new Error('down')))).rejects.toThrow('down')
    expect(await cache.get('a', async () => 'back')).toBe('back')
  })
})
