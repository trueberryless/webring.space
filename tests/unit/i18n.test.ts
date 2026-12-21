import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it, vi } from 'vitest'

import en from '../../i18n/en.json'
import {
  applyLocaleGlobally,
  bindI18n,
  DEFAULT_LOCALE,
  isolate,
  isSupportedLocale,
  langAttr,
  LOCALES,
  localeDir,
  switchLocale,
} from '~/utils/i18n'

describe('locales', () => {
  it('lists unique locales with english first', () => {
    expect(new Set(LOCALES.map((l) => l.code)).size).toBe(LOCALES.length)
    expect(LOCALES[0]!.code).toBe(DEFAULT_LOCALE)
  })

  it('recognises supported codes', () => {
    expect(isSupportedLocale('en')).toBe(true)
    expect(isSupportedLocale('de')).toBe(true)
    expect(isSupportedLocale('xx')).toBe(false)
    expect(isSupportedLocale(null)).toBe(false)
  })

  it('ships a complete catalog for every locale', () => {
    const reference = keysOf(en)
    for (const { code } of LOCALES) {
      const path = fileURLToPath(new URL(`../../i18n/${code}.json`, import.meta.url))
      expect(existsSync(path), code).toBe(true)
      expect(keysOf(JSON.parse(readFileSync(path, 'utf8'))), code).toEqual(reference)
    }
  })

  it('names no other app in any catalog', () => {
    for (const { code } of LOCALES) {
      const path = fileURLToPath(new URL(`../../i18n/${code}.json`, import.meta.url))
      expect(readFileSync(path, 'utf8'), code).not.toMatch(/skytick/i)
    }
  })

  it('marks the right-to-left scripts', () => {
    expect(LOCALES.filter((l) => l.dir === 'rtl').map((l) => l.code)).toEqual(['ar', 'ckb', 'fa', 'he', 'ur'])
  })

  it('knows the text direction', () => {
    expect(localeDir('ar')).toBe('rtl')
    expect(localeDir('de')).toBe('ltr')
    expect(localeDir('unknown')).toBe('ltr')
  })
})

describe('switchLocale', () => {
  it('loads messages before switching the bound composer', async () => {
    const order: string[] = []
    const composer = {
      locale: {
        _v: 'en',
        get value() {
          return this._v
        },
        set value(v: string) {
          order.push(`set ${v}`)
          this._v = v
        },
      },
    }
    bindI18n(composer, async (code) => void order.push(`load ${code}`))
    await switchLocale('de')
    expect(order).toEqual(['load de', 'set de'])
  })

  it('ignores unsupported codes', async () => {
    const loader = vi.fn(() => Promise.resolve())
    bindI18n({ locale: { value: 'en' } }, loader)
    await switchLocale('xx')
    await applyLocaleGlobally('xx')
    expect(loader).not.toHaveBeenCalled()
  })
})

describe('langAttr', () => {
  it('canonicalizes valid tags', () => {
    expect(langAttr('EN-us')).toBe('en-US')
    expect(langAttr(' de ')).toBe('de')
  })

  it('returns undefined for invalid values', () => {
    expect(langAttr('')).toBeUndefined()
    expect(langAttr(null)).toBeUndefined()
    expect(langAttr('not a tag')).toBeUndefined()
    expect(langAttr('123')).toBeUndefined()
  })
})

function keysOf(messages: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(messages)
    .flatMap(([key, value]) =>
      value && typeof value === 'object'
        ? keysOf(value as Record<string, unknown>, `${prefix}${key}.`)
        : [`${prefix}${key}`],
    )
    .sort()
}

describe('isolate', () => {
  it('wraps text in first strong isolate marks so it keeps its own direction', () => {
    expect(isolate('@alice.test')).toBe('\u2068@alice.test\u2069')
  })
})
