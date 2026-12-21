import { describe, expect, it, vi } from 'vitest'
import { ACCENT_PRESETS } from '~/composables/useAccent'
import { LOCALES } from '~/utils/i18n'
import { inSetup } from '../support/nuxt'
import { signIn } from '../support/session'
import '../support/reset'

describe('useSpacesSupport', () => {
  it('caches the answer of the pds', async () => {
    const airspace = signIn()
    const { ensure, supported } = useSpacesSupport()
    expect(await ensure()).toBe(true)
    expect(await ensure()).toBe(true)
    expect(supported.value).toBe(true)
    expect(airspace.vault.supported).toHaveBeenCalledTimes(1)
  })

  it('is unsupported without a session or when the check fails', async () => {
    expect(await useSpacesSupport().ensure()).toBe(false)
    const airspace = signIn()
    airspace.vault.supported.mockRejectedValue(new Error('x'))
    expect(await useSpacesSupport().ensure()).toBe(false)
  })
})

describe('useLocale', () => {
  it('lists locales and switches the interface language', async () => {
    const { current, dir, setLocale, applyLocale, locales } = await inSetup(() => useLocale())
    expect(locales.map((l) => l.code)).toEqual(LOCALES.map((l) => l.code))
    expect(locales).toHaveLength(40)
    expect(current.value).toBe('en')
    await applyLocale('ar')
    expect(current.value).toBe('ar')
    expect(dir.value).toBe('rtl')
    setLocale('xx')
    await applyLocale('xx')
    setLocale('ar')
    expect(current.value).toBe('ar')
    setLocale('en')
    await vi.waitFor(() => expect(current.value).toBe('en'))
  })
})

describe('useAccent', () => {
  it('applies the accessible variants and remembers the choice', async () => {
    const { accent, setAccent } = await inSetup(() => useAccent())
    setAccent(ACCENT_PRESETS[1].value)
    expect(accent.value).toBe(ACCENT_PRESETS[1].value)
    expect(localStorage.getItem('webring-accent')).toBe(ACCENT_PRESETS[1].value)
    const style = document.documentElement.style
    expect(style.getPropertyValue('--accent-light')).toMatch(/^#[0-9a-f]{6}$/)
    expect(style.getPropertyValue('--accent-dark')).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('does not persist when asked not to and ignores invalid colors', async () => {
    const { setAccent } = await inSetup(() => useAccent())
    const style = document.documentElement.style
    style.removeProperty('--accent-light')
    setAccent('#10b981', false)
    expect(localStorage.getItem('webring-accent')).toBeNull()
    const applied = style.getPropertyValue('--accent-light')
    setAccent('not-a-color', false)
    expect(style.getPropertyValue('--accent-light')).toBe(applied)
  })

  it('restores the stored accent and falls back to the current one', async () => {
    localStorage.setItem('webring-accent', '#f43f5e')
    const { accent, restoreAccent } = await inSetup(() => useAccent())
    restoreAccent()
    expect(accent.value).toBe('#f43f5e')
    localStorage.removeItem('webring-accent')
    restoreAccent()
    expect(accent.value).toBe('#f43f5e')
  })

  it('survives unavailable storage', async () => {
    const { accent, setAccent, restoreAccent } = await inSetup(() => useAccent())
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    setAccent('#06b6d4')
    restoreAccent()
    expect(accent.value).toBe('#06b6d4')
  })

  it('previews a color without keeping it and goes back to the chosen one', async () => {
    const { accent, previewAccent, setAccent } = await inSetup(() => useAccent())
    const style = document.documentElement.style
    setAccent('#3b82f6')
    const chosen = style.getPropertyValue('--accent-light')
    previewAccent('#f43f5e')
    expect(style.getPropertyValue('--accent-light')).not.toBe(chosen)
    expect(accent.value).toBe('#3b82f6')
    expect(localStorage.getItem('webring-accent')).toBe('#3b82f6')
    previewAccent(null)
    expect(style.getPropertyValue('--accent-light')).toBe(chosen)
  })
})

describe('useInstallApp', () => {
  function offerPrompt(outcome: 'accepted' | 'dismissed' = 'accepted') {
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt: vi.fn(async () => undefined),
      userChoice: Promise.resolve({ outcome }),
    })
    useInstallPrompt().value = event
    return event
  }

  it('offers manual steps on iOS and hides the banner once dismissed', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')
    const install = await inSetup(() => useInstallApp())
    expect(install.needsIosSteps.value).toBe(true)
    expect(install.available.value).toBe(true)
    expect(install.showBanner.value).toBe(true)
    install.dismiss()
    expect(install.showBanner.value).toBe(false)
    expect(localStorage.getItem('webring-install-dismissed')).toBeTruthy()
    expect(await install.install()).toBe(false)
  })

  it('detects an iPad that reports itself as a Mac', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)')
    vi.spyOn(navigator, 'maxTouchPoints', 'get').mockReturnValue(5)
    expect((await inSetup(() => useInstallApp())).needsIosSteps.value).toBe(true)
  })

  it('prompts through the browser once and reports the outcome', async () => {
    const accepted = offerPrompt('accepted')
    const install = await inSetup(() => useInstallApp())
    expect(install.canPrompt.value).toBe(true)
    expect(install.installed.value).toBe(false)
    expect(await install.install()).toBe(true)
    expect(accepted.prompt).toHaveBeenCalledOnce()
    expect(install.canPrompt.value).toBe(false)
    expect(await install.install()).toBe(false)

    offerPrompt('dismissed')
    expect(await install.install()).toBe(false)
  })

  it('reports an installed app and offers nothing', async () => {
    offerPrompt()
    useState('webring-install-done').value = true
    const install = await inSetup(() => useInstallApp())
    expect(install.installed.value).toBe(true)
    expect(install.available.value).toBe(false)
  })

  it('treats a standalone display mode as installed', async () => {
    offerPrompt()
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    const install = await inSetup(() => useInstallApp())
    expect(install.installed.value).toBe(true)
  })

  it('treats a recently dismissed prompt as dismissed and an old one as expired', async () => {
    offerPrompt()
    localStorage.setItem('webring-install-dismissed', String(Date.now()))
    expect((await inSetup(() => useInstallApp())).showBanner.value).toBe(false)
    clearNuxtState()
    offerPrompt()
    localStorage.setItem('webring-install-dismissed', String(Date.now() - 30 * 24 * 60 * 60 * 1000))
    expect((await inSetup(() => useInstallApp())).showBanner.value).toBe(true)
  })

  it('shows the banner when storage is unavailable and survives failed writes', async () => {
    offerPrompt()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const install = await inSetup(() => useInstallApp())
    expect(install.showBanner.value).toBe(true)
    install.dismiss()
    expect(install.showBanner.value).toBe(false)
  })
})
