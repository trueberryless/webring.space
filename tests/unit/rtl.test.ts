import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const APP = join(ROOT, 'app')
const DIRECTIONAL_ICON_RE = /i-pixelarticons-(?:arrow-left|arrow-right|login|logout|undo)\b/g
const MIRROR = 'rtl:-scale-x-100'
const TAG_RE = /<(\/?)([A-Za-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g
const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link'])
const USER_TEXT_RE =
  /\{\{\s*(?:ring|member|entry\.ring|entry\.site)\.(?:name|title|description)\s*\}\}|\{\{\s*entry\.(?:name|title)\s*\}\}/g
const HANDLE_RE = /@\{\{[^}]+\}\}/g

describe('right-to-left rules', () => {
  it('mirrors every directional icon', () => {
    const offenders: string[] = []
    for (const file of sourceFiles()) {
      if (file.endsWith('app.config.ts')) continue
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(DIRECTIONAL_ICON_RE)) {
        const context = file.endsWith('.vue') ? tagAround(text, match.index) : objectAround(text, match.index)
        if (!context.includes(MIRROR)) offenders.push(`${relative(ROOT, file)}: ${match[0]}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('lets names, titles and descriptions that people write keep their own direction', () => {
    const offenders: string[] = []
    for (const file of vueFiles()) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(USER_TEXT_RE)) {
        const parent = parentTag(text, match.index)
        if (!/\sdir="(?:auto|ltr|rtl)"/.test(parent)) offenders.push(`${relative(ROOT, file)}: ${match[0]}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('isolates every handle', () => {
    const offenders: string[] = []
    for (const file of vueFiles()) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(HANDLE_RE)) {
        if (!parentTag(text, match.index).startsWith('<bdi')) offenders.push(`${relative(ROOT, file)}: ${match[0]}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('keeps address and handle fields left to right', () => {
    const offenders: string[] = []
    for (const file of vueFiles()) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(/<UInput\b/g)) {
        const tag = tagAround(text, match.index + 1)
        if (!/type="url"|placeholder="alice\.bsky\.social"/.test(tag)) continue
        const own = /\sdir="ltr"/.test(tag)
        const wrapped = /\sdir="ltr"/.test(parentTag(text, match.index))
        if (!own && !wrapped) offenders.push(relative(ROOT, file))
      }
    }
    expect(offenders).toEqual([])
  })
})

describe('page titles', () => {
  it('end with the site name after a middle dot on every page', () => {
    const offenders: string[] = []
    for (const file of vueFiles().filter(
      (path) => path.includes(`${join('app', 'pages')}`) || path.endsWith('error.vue'),
    )) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(/useHead\(\(\) => \(\{ title: `([^`]*)`/g)) {
        if (!match[1]!.endsWith(' · webring.space')) offenders.push(`${relative(ROOT, file)}: ${match[1]}`)
      }
    }
    expect(offenders).toEqual([])
  })
})

function sourceFiles(dir = APP): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(vue|ts)$/.test(entry.name) ? [path] : []
  })
}

function vueFiles(): string[] {
  return sourceFiles().filter((path) => path.endsWith('.vue'))
}

function tagAround(text: string, index: number): string {
  const start = text.lastIndexOf('<', index)
  TAG_RE.lastIndex = start
  const match = TAG_RE.exec(text)
  return match && match.index === start ? match[0] : text.slice(start, text.indexOf('>', index) + 1)
}

function objectAround(text: string, index: number): string {
  return text.slice(text.lastIndexOf('{', index), text.indexOf('}', text.indexOf('}', index) + 1) + 1)
}

function parentTag(text: string, index: number): string {
  const stack: string[] = []
  TAG_RE.lastIndex = text.indexOf('<template')
  for (let match = TAG_RE.exec(text); match && match.index < index; match = TAG_RE.exec(text)) {
    const [whole, closing, name, , selfClosing] = match
    if (closing) {
      const open = stack.findLastIndex((tag) => new RegExp(`^<${name}[\\s/>]`).test(tag))
      if (open !== -1) stack.splice(open)
    } else if (!selfClosing && !VOID_TAGS.has(name!.toLowerCase())) {
      stack.push(whole)
    }
  }
  return stack.at(-1) ?? ''
}
