import type { Locale, Messages } from '@nuxt/ui'
import en from '@nuxt/ui/runtime/locale/en.js'
import { shallowReactive } from 'vue'

import { localeDir } from './i18n'

type UiLocale = Locale<Messages>

const UI_LOCALES: Record<string, () => Promise<{ default: UiLocale }>> = {
  ar: () => import('@nuxt/ui/runtime/locale/ar.js'),
  bg: () => import('@nuxt/ui/runtime/locale/bg.js'),
  bn: () => import('@nuxt/ui/runtime/locale/bn.js'),
  ca: () => import('@nuxt/ui/runtime/locale/ca.js'),
  ckb: () => import('@nuxt/ui/runtime/locale/ckb.js'),
  cs: () => import('@nuxt/ui/runtime/locale/cs.js'),
  da: () => import('@nuxt/ui/runtime/locale/da.js'),
  de: () => import('@nuxt/ui/runtime/locale/de.js'),
  el: () => import('@nuxt/ui/runtime/locale/el.js'),
  es: () => import('@nuxt/ui/runtime/locale/es.js'),
  fa: () => import('@nuxt/ui/runtime/locale/fa_ir.js'),
  fi: () => import('@nuxt/ui/runtime/locale/fi.js'),
  fr: () => import('@nuxt/ui/runtime/locale/fr.js'),
  he: () => import('@nuxt/ui/runtime/locale/he.js'),
  hi: () => import('@nuxt/ui/runtime/locale/hi.js'),
  hr: () => import('@nuxt/ui/runtime/locale/hr.js'),
  hu: () => import('@nuxt/ui/runtime/locale/hu.js'),
  id: () => import('@nuxt/ui/runtime/locale/id.js'),
  it: () => import('@nuxt/ui/runtime/locale/it.js'),
  ja: () => import('@nuxt/ui/runtime/locale/ja.js'),
  ko: () => import('@nuxt/ui/runtime/locale/ko.js'),
  ms: () => import('@nuxt/ui/runtime/locale/ms.js'),
  nl: () => import('@nuxt/ui/runtime/locale/nl.js'),
  no: () => import('@nuxt/ui/runtime/locale/nb_no.js'),
  pl: () => import('@nuxt/ui/runtime/locale/pl.js'),
  pt: () => import('@nuxt/ui/runtime/locale/pt.js'),
  ro: () => import('@nuxt/ui/runtime/locale/ro.js'),
  ru: () => import('@nuxt/ui/runtime/locale/ru.js'),
  sk: () => import('@nuxt/ui/runtime/locale/sk.js'),
  sv: () => import('@nuxt/ui/runtime/locale/sv.js'),
  th: () => import('@nuxt/ui/runtime/locale/th.js'),
  tr: () => import('@nuxt/ui/runtime/locale/tr.js'),
  uk: () => import('@nuxt/ui/runtime/locale/uk.js'),
  ur: () => import('@nuxt/ui/runtime/locale/ur.js'),
  vi: () => import('@nuxt/ui/runtime/locale/vi.js'),
  zh: () => import('@nuxt/ui/runtime/locale/zh_cn.js'),
}

const loaded = shallowReactive(new Map<string, UiLocale>([['en', en]]))

export async function loadUiLocale(code: string): Promise<void> {
  const load = UI_LOCALES[code]
  if (!load || loaded.has(code)) return
  loaded.set(code, (await load()).default)
}

export function uiLocaleFor(code: string): UiLocale {
  const locale = loaded.get(code) ?? en
  return { ...locale, code, dir: localeDir(code) }
}
