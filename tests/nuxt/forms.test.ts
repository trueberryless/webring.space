import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import RingForm from '~/components/RingForm.vue'
import SiteForm from '~/components/SiteForm.vue'
import '../support/reset'

describe('site form', () => {
  it('moves focus to the first field that needs fixing', async () => {
    const form = await mountSuspended(SiteForm, { props: { submitLabel: 'Join' }, attachTo: document.body })
    await form.find('form').trigger('submit')
    await expect.poll(() => document.activeElement?.getAttribute('name')).toBe('url')
    form.unmount()
  })
})

describe('ring form', () => {
  it('moves focus to the first field that needs fixing', async () => {
    const form = await mountSuspended(RingForm, { props: { submitLabel: 'Create' }, attachTo: document.body })
    await form.find('form').trigger('submit')
    await expect.poll(() => document.activeElement?.getAttribute('name')).toBe('name')
    form.unmount()
  })
})
