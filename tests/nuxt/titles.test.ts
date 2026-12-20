import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import Developers from '~/pages/developers.vue'
import Login from '~/pages/login.vue'
import Privacy from '~/pages/privacy.vue'
import Terms from '~/pages/terms.vue'
import Translations from '~/pages/translations/index.vue'
import '../support/reset'

describe('page titles', () => {
  it('name the page once, then the site', async () => {
    const titles = new Map([
      [Login, 'Sign in · webring.space'],
      [Terms, 'Terms of Service · webring.space'],
      [Privacy, 'Privacy Policy · webring.space'],
      [Developers, 'For developers · webring.space'],
      [Translations, 'Translations & AI · webring.space'],
    ])
    for (const [page, title] of titles) {
      await mountSuspended(page)
      await expect.poll(() => document.title).toBe(title)
    }
  })
})
