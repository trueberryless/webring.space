import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import AppBottomNav from '~/components/AppBottomNav.vue'
import { useHydrated } from '~/composables/useAirspace'
import { signIn } from '../support/session'

describe('bottom navigation', () => {
  it('sends signed out visitors straight to the sign in page and keeps the tab highlighted there', async () => {
    useHydrated().value = true
    const nav = await mountSuspended(AppBottomNav, { route: '/login?redirect=/me' })
    const link = nav.get('a[href^="/login"], a[href="/me"]')
    expect(link.attributes('href')).toBe('/login?redirect=/me')
    expect(link.attributes('aria-current')).toBe('page')
  })

  it('links signed in people to their webrings', async () => {
    signIn()
    useHydrated().value = true
    const nav = await mountSuspended(AppBottomNav, { route: '/login' })
    const link = nav.get('a[href^="/login"], a[href="/me"]')
    expect(link.attributes('href')).toBe('/me')
    expect(link.attributes('aria-current')).toBeUndefined()
  })

  it('has a name of its own next to the main navigation in the header', async () => {
    const nav = await mountSuspended(AppBottomNav)
    expect(nav.get('nav').attributes('aria-label')).toBe('Tab bar')
  })
})
