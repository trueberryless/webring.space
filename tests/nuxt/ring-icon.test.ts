import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import RingIconPicker from '~/components/RingIconPicker.vue'
import RingTile from '~/components/RingTile.vue'
import { switchLocale } from '~/utils/i18n'
import type { IconChoice } from '~/utils/ring-icon'
import '../support/reset'

const CID = 'bafkreibme22gw2h7y2h7tg2fhqotaqjucnbc24deqo72b6mkl2egezxhvy'

describe('ring tile', () => {
  it('shows the picture through the icon route', async () => {
    const tile = await mountSuspended(RingTile, {
      props: { seed: 's', name: 'Cozy', did: 'did:plc:owner', icon: { cid: CID, mimeType: 'image/png' } },
    })
    expect(tile.find('img').attributes('src')).toBe(`/icon/did%3Aplc%3Aowner/${CID}`)
    await tile.find('img').trigger('error')
    expect(tile.text()).toBe('C')
  })

  it('draws sprites and icons on their color, and the first letter otherwise', async () => {
    const sprite = await mountSuspended(RingTile, {
      props: { seed: 's', name: 'Cozy', emblem: { name: 'sprite:cat', color: 'green' } },
    })
    expect(sprite.find('svg path').exists()).toBe(true)
    expect(sprite.attributes('style')).toContain('var(--green)')
    const unknown = await mountSuspended(RingTile, {
      props: { seed: 's', name: 'äpfel', emblem: { name: 'pixel:gone' } },
    })
    expect(unknown.text()).toBe('Ä')
  })
})

describe('ring icon picker', () => {
  afterEach(() => switchLocale('en'))

  async function mountPicker(props: Record<string, unknown> = {}) {
    const updates: (IconChoice | null)[] = []
    const picker = await mountSuspended(RingIconPicker, {
      props: {
        name: 'Cozy cat blogs',
        seed: 'seed',
        modelValue: null,
        'onUpdate:modelValue': (value: IconChoice | null) => updates.push(value),
        ...props,
      },
    })
    return { picker, updates }
  }

  it('suggests icons that match the ring and picks one', async () => {
    const { picker, updates } = await mountPicker()
    const suggested = picker.find('[role="radiogroup"]')
    expect(suggested.attributes('aria-label')).toBe('Suggested for this ring')
    const cat = suggested.find('input[aria-label="Cat"]')
    await cat.trigger('change')
    expect(updates.at(-1)).toEqual({ kind: 'emblem', emblem: { name: 'sprite:cat', color: 'pink' } })
  })

  it('searches the icons and recolors the chosen one', async () => {
    const { picker, updates } = await mountPicker({
      modelValue: { kind: 'emblem', emblem: { name: 'pixel:music', color: 'cyan' } },
    })
    expect(picker.find('[role="tab"][aria-selected="true"]').text()).toBe('Icons')
    await picker.find('input[type="search"]').setValue('linu')
    const options = picker
      .findAll('[role="radiogroup"][aria-label="Icons"] input')
      .map((input) => input.attributes('aria-label'))
    expect(options).toEqual(['Linux'])
    await picker.find('input[aria-label="Violet"]').trigger('change')
    expect(updates.at(-1)).toEqual({ kind: 'emblem', emblem: { name: 'pixel:music', color: 'violet' } })
    await picker.find('input[type="search"]').setValue('nothing at all')
    expect(picker.text()).toContain('No icon matches that.')
  })

  it('follows the reading direction with the arrow keys in a right-to-left language', async () => {
    await switchLocale('ar')
    const { picker } = await mountPicker()
    const tabs = picker.findAll('[role="tab"]')
    await tabs[0]!.trigger('keydown', { key: 'ArrowLeft' })
    expect(picker.find('[role="tab"][aria-selected="true"]').attributes('id')).toBe(tabs[1]!.attributes('id'))
    await picker.find('[role="tab"][aria-selected="true"]').trigger('keydown', { key: 'ArrowRight' })
    expect(picker.find('[role="tab"][aria-selected="true"]').attributes('id')).toBe(tabs[0]!.attributes('id'))
  })

  it('moves between tabs with the arrow keys and hides pictures for private rings', async () => {
    const { picker } = await mountPicker()
    await picker.find('[role="tab"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(picker.find('[role="tab"][aria-selected="true"]').text()).toBe('Picture')
    expect(picker.text()).toContain('Drop a picture here')
    const hidden = await mountPicker({ allowUpload: false })
    expect(hidden.picker.findAll('[role="tab"]').map((tab) => tab.text())).toEqual(['8-bit', 'Icons'])
    expect(hidden.picker.text()).toContain('Private rings can use the 8-bit sprites and icons.')
  })

  it('turns away files that are not pictures', async () => {
    const { picker } = await mountPicker({ modelValue: { kind: 'stored', icon: { cid: CID, mimeType: 'image/png' } } })
    const input = picker.find('input[type="file"]')
    const file = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })
    Object.defineProperty(input.element, 'files', { value: [file] })
    await input.trigger('change')
    expect(picker.find('[role="alert"]').text()).toBe('This file is not a picture that can be read.')
  })

  it('goes back to the first letter and rolls the dice', async () => {
    const { picker, updates } = await mountPicker({
      modelValue: { kind: 'emblem', emblem: { name: 'sprite:cat' } },
    })
    await picker
      .findAll('button')
      .find((b) => b.text() === 'Use the first letter')!
      .trigger('click')
    expect(updates.at(-1)).toBeNull()
    await picker
      .findAll('button')
      .find((b) => b.text() === 'Surprise me')!
      .trigger('click')
    expect(updates.at(-1)).toMatchObject({ kind: 'emblem' })
  })
})
