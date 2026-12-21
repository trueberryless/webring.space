import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import RingForm from '~/components/RingForm.vue'
import SiteForm from '~/components/SiteForm.vue'
import Login from '~/pages/login.vue'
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

describe('sign in form', () => {
  it('labels the handle field', async () => {
    const page = await mountSuspended(Login)
    const label = page.get('label')
    expect(label.text()).toBe('Handle or PDS')
    expect(page.get('input[name="identifier"]').attributes('id')).toBe(label.attributes('for'))
  })
})

describe('address fields', () => {
  it('stay left to right in every language', async () => {
    const site = await mountSuspended(SiteForm, { props: { submitLabel: 'Join' } })
    expect(site.get('input[name="url"]').attributes('dir')).toBe('ltr')
    const ring = await mountSuspended(RingForm, { props: { submitLabel: 'Create' } })
    expect(ring.get('input[name="homepage"]').attributes('dir')).toBe('ltr')
    const login = await mountSuspended(Login)
    expect(login.get('input[name="identifier"]').element.closest('[dir]')?.getAttribute('dir')).toBe('ltr')
  })
})
