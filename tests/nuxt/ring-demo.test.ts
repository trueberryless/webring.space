import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import RingDemo from '~/components/RingDemo.vue'

describe('ring demo', () => {
  it('walks around the circle in both directions', async () => {
    const demo = await mountSuspended(RingDemo)
    const [prev, next] = demo.findAll('button')
    const address = () => demo.get('[role="status"]').text()
    const start = address()
    await prev!.trigger('click')
    expect(address()).toBe('dave.example')
    await next!.trigger('click')
    expect(address()).toBe(start)
    for (let step = 0; step < 4; step++) await next!.trigger('click')
    expect(address()).toBe(start)
  })
})
