import { describe, expect, it, vi } from 'vitest'
import { inSetup } from '../support/nuxt'
import { signIn } from '../support/session'
import '../support/reset'

async function setup({ spaces = true } = {}) {
  const airspace = signIn()
  useHydrated().value = true
  useSpacesSupport().supported.value = spaces
  const state = await inSetup(() => ({
    preferences: usePreferences(),
    meta: usePreferencesMeta(),
    accent: useAccent(),
  }))
  state.preferences.baseline()
  return { airspace, ...state }
}

describe('usePreferences', () => {
  it('saves the settings of this device when the account has none yet', async () => {
    const { airspace, preferences, accent, meta } = await setup()
    accent.setAccent('#10b981')
    expect(preferences.touch()).toBe(true)
    expect(preferences.touch()).toBe(false)
    await preferences.sync()
    expect(airspace.vault.preferences.value).toMatchObject({ accent: '#10b981', locale: 'en' })
    expect(airspace.vault.manage.ensure).toHaveBeenCalled()
    expect(meta.value.synced).toBe(true)
  })

  it('applies newer settings from the account without saving them back', async () => {
    const { airspace, preferences, accent, meta } = await setup()
    airspace.vault.preferences.value = { accent: '#f43f5e', updatedAt: '2030-01-01T00:00:00.000Z' }
    await preferences.sync()
    expect(accent.accent.value).toBe('#f43f5e')
    expect(airspace.vault.preferences.put).not.toHaveBeenCalled()
    expect(meta.value).toEqual({ synced: true, updatedAt: '2030-01-01T00:00:00.000Z' })
  })

  it('does nothing when both sides agree', async () => {
    const { airspace, preferences, meta } = await setup()
    airspace.vault.preferences.value = { updatedAt: '2030-01-01T00:00:00.000Z' }
    meta.value = { synced: true, updatedAt: '2030-01-01T00:00:00.000Z' }
    await preferences.sync()
    expect(airspace.vault.preferences.put).not.toHaveBeenCalled()
  })

  it('keeps settings on the device when the PDS has no private spaces', async () => {
    const { airspace, preferences } = await setup({ spaces: false })
    await preferences.push()
    await preferences.sync()
    expect(airspace.vault.preferences.get).not.toHaveBeenCalled()
    expect(airspace.vault.preferences.put).not.toHaveBeenCalled()
  })

  it('logs and survives a failed read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { airspace, preferences } = await setup()
    airspace.vault.preferences.get.mockRejectedValueOnce(new Error('down'))
    await preferences.sync()
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('settings'), expect.anything())
  })

  it('reapplies a different language from the account', async () => {
    const { airspace, preferences } = await setup()
    airspace.vault.preferences.value = { locale: 'xx', updatedAt: '2030-01-01T00:00:00.000Z' }
    await preferences.sync()
    expect(preferences.values().locale).toBe('en')
  })
})
