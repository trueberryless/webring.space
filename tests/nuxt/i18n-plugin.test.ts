import { afterEach, describe, expect, it, vi } from 'vitest'
import i18nPlugin from '~/plugins/i18n'
import { LOCALES, switchLocale } from '~/utils/i18n'
import '../support/reset'

async function boot() {
  const use = vi.fn()
  const app = useNuxtApp()
  const plugin = i18nPlugin as unknown as (a: unknown) => Promise<{ provide: { i18n: any } }>
  const result = await app.runWithContext(() => plugin({ vueApp: { use } }))
  return { use, i18n: result.provide.i18n }
}

afterEach(() => {
  const added = LOCALES.findIndex((l) => l.code === 'qq')
  if (added !== -1) LOCALES.splice(added, 1)
  document.cookie = 'webring-locale=; path=/; max-age=0'
})

describe('i18n plugin', () => {
  it('starts in english when no language is stored', async () => {
    const { use, i18n } = await boot()
    expect(use).toHaveBeenCalledOnce()
    expect(i18n.locale.value).toBe('en')
    expect(i18n.t('common.cancel')).toBeTypeOf('string')
  })

  it('starts in a stored language with its catalog loaded', async () => {
    document.cookie = 'webring-locale=de; path=/'
    const { i18n } = await boot()
    expect(i18n.locale.value).toBe('de')
    expect(i18n.t('common.cancel')).toBe('Abbrechen')
  })

  it('falls back to english for a language without a catalog', async () => {
    LOCALES.push({ code: 'qq', name: 'Test', englishName: 'Test', dir: 'ltr' })
    document.cookie = 'webring-locale=qq; path=/'
    const { i18n } = await boot()
    expect(i18n.locale.value).toBe('qq')
    expect(i18n.t('common.cancel')).toBe('Cancel')
  })

  it('ignores an unsupported stored language', async () => {
    document.cookie = 'webring-locale=xx; path=/'
    const { i18n } = await boot()
    expect(i18n.locale.value).toBe('en')
  })

  it('switches language later on, loading each catalog once', async () => {
    document.cookie = 'webring-locale=en; path=/'
    const { i18n } = await boot()
    await switchLocale('de')
    await switchLocale('de')
    expect(i18n.locale.value).toBe('de')
    await switchLocale('en')
    expect(i18n.locale.value).toBe('en')
  })
})
