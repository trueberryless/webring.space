import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import AnimationToggle from '~/components/AnimationToggle.vue'
import AppBackdrop from '~/components/AppBackdrop.vue'
import CoinRain from '~/components/CoinRain.vue'
import Logo from '~/components/Logo.vue'
import RingList from '~/components/RingList.vue'
import { inSetup } from '../support/nuxt'
import '../support/reset'

const CODE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
]

function press(keys: readonly string[], target: EventTarget = window) {
  for (const key of keys) target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

describe('useAnimations', () => {
  it('pauses every animation through a class on the root and remembers it', async () => {
    const { paused, setPaused } = await inSetup(() => useAnimations())
    setPaused(true)
    expect(paused.value).toBe(true)
    expect(document.documentElement.classList.contains('motion-paused')).toBe(true)
    expect(localStorage.getItem('webring-animations')).toBe('paused')
    setPaused(false)
    expect(document.documentElement.classList.contains('motion-paused')).toBe(false)
  })

  it('restores the stored choice and otherwise follows reduced motion', async () => {
    const { paused, restoreAnimations } = await inSetup(() => useAnimations())
    localStorage.setItem('webring-animations', 'paused')
    restoreAnimations()
    expect(paused.value).toBe(true)

    localStorage.removeItem('webring-animations')
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    restoreAnimations()
    expect(paused.value).toBe(true)
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    restoreAnimations()
    expect(paused.value).toBe(false)
  })

  it('survives unavailable storage', async () => {
    const { paused, setPaused, restoreAnimations } = await inSetup(() => useAnimations())
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    setPaused(true)
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    restoreAnimations()
    expect(paused.value).toBe(false)
  })
})

describe('useKonamiCode', () => {
  const Host = defineComponent({
    setup() {
      useKonamiCode()
      return () => h('input')
    },
  })

  it('rains coins and shows a toast after the code', async () => {
    const host = await mountSuspended(Host)
    press(CODE)
    expect(useCoinRain().value).toBe(1)
    await vi.waitFor(() => expect(useToast().toasts.value.some((toast) => toast.id === 'konami')).toBe(true))
    host.unmount()
  })

  it('ignores keys typed into fields', async () => {
    const host = await mountSuspended(Host, { attachTo: document.body })
    press(CODE, host.find('input').element)
    expect(useCoinRain().value).toBe(0)
    host.unmount()
  })
})

describe('coin rain', () => {
  it('shows falling coins, then clears them', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const rain = await mountSuspended(CoinRain)
    expect(rain.find('.rain').exists()).toBe(false)
    useCoinRain().value++
    await nextTick()
    expect(rain.findAll('.drop')).toHaveLength(24)
    expect(rain.find('.rain').attributes('aria-hidden')).toBe('true')
    vi.advanceTimersByTime(3000)
    await nextTick()
    expect(rain.find('.rain').exists()).toBe(false)
    vi.useRealTimers()
  })

  it('stays still when animations are paused', async () => {
    const rain = await mountSuspended(CoinRain)
    useAnimations().setPaused(true)
    useCoinRain().value++
    await nextTick()
    expect(rain.find('.rain').exists()).toBe(false)
  })
})

describe('retro components', () => {
  it('keeps the flying sprites away from assistive technology', async () => {
    const backdrop = await mountSuspended(AppBackdrop)
    expect(backdrop.attributes('aria-hidden')).toBe('true')
    expect(backdrop.findAll('.flyer').length).toBeGreaterThan(5)
    expect(backdrop.findAll('svg[aria-hidden="true"]').length).toBe(backdrop.findAll('svg').length)
    expect(backdrop.findAll('.mural').length).toBeGreaterThan(3)
    expect(backdrop.find('.walker svg').exists()).toBe(true)
    expect(backdrop.findAll('.pixel-outline')).toHaveLength(backdrop.findAll('.flyer').length + 1)
    expect(backdrop.findAll('.pixel-shadow')).toHaveLength(backdrop.findAll('.flyer').length + 1)
    expect(backdrop.findAll('.mural .pixel-outline')).toHaveLength(0)
    expect(backdrop.findAll('.walker .pixel-trail')).toHaveLength(0)
    const trails = backdrop.findAll('.flyer .pixel-trail').length
    expect(trails).toBeGreaterThan(0)
    expect(trails).toBeLessThan(backdrop.findAll('.flyer').length)
  })

  it('names the pause button after what it does', async () => {
    const toggle = await mountSuspended(AnimationToggle)
    const button = toggle.find('button')
    expect(button.attributes('aria-label')).toBe('Pause animations')
    await button.trigger('click')
    expect(button.attributes('aria-label')).toBe('Play animations')

    const labelled = await mountSuspended(AnimationToggle, { props: { label: true } })
    expect(labelled.text()).toContain('Play animations')
  })

  it('draws the logo as pixels with an accessible name', async () => {
    const logo = await mountSuspended(Logo)
    expect(logo.attributes('role')).toBe('img')
    expect(logo.attributes('aria-label')).toBe('webring.space')
    expect(logo.attributes('shape-rendering')).toBe('crispEdges')
    const decorative = await mountSuspended(Logo, { props: { decorative: true } })
    expect(decorative.attributes('aria-hidden')).toBe('true')
  })

  it('draws its shadow as one pixel-aligned silhouette instead of a blurry filter', async () => {
    const logo = await mountSuspended(Logo, { props: { size: 64, shadow: true, decorative: true } })
    expect(logo.attributes('viewBox')).toBe('0 0 17 17')
    expect(logo.attributes('width')).toBe('68')
    const shadow = logo.find('g[transform="translate(1 1)"]')
    expect(shadow.findAll('path')).toHaveLength(1)
    expect(shadow.find('path').attributes('fill')).toBe('var(--ink)')
  })

  it('gives every ring a colored tile with its initial', async () => {
    const list = await mountSuspended(RingList, {
      props: {
        rings: [
          {
            uri: 'at://did:plc:a/space.webring.ring/1',
            did: 'did:plc:a',
            rkey: '1',
            name: 'astro sites',
            joinPolicy: 'open' as const,
            memberCount: 3,
            createdAt: '2026-01-01',
          },
        ],
      },
    })
    const tile = list.find('.ring-tile')
    expect(tile.text()).toBe('A')
    expect(tile.attributes('aria-hidden')).toBe('true')
    expect(tile.attributes('style')).toContain('var(--')
  })
})
