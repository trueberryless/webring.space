import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import {
  EMBLEMS,
  emblemColor,
  emblemLabelKey,
  findEmblem,
  randomEmblem,
  searchEmblems,
  suggestEmblems,
} from '~/utils/emblems'
import { SPRITES } from '~/utils/sprites'
import { normalizeEmblem } from '~~/shared/webring/icon'

const require = createRequire(import.meta.url)
const pixelarticons = require('@iconify-json/pixelarticons/icons.json') as { icons: Record<string, unknown> }
const en = JSON.parse(readFileSync('i18n/en.json', 'utf8')) as { emblems: Record<string, string> }
const label = (entry: (typeof EMBLEMS)[number]) => en.emblems[entry.id] ?? entry.id

describe('emblem catalog', () => {
  it('has unique ids that survive the record format', () => {
    expect(new Set(EMBLEMS.map((e) => e.id)).size).toBe(EMBLEMS.length)
    for (const entry of EMBLEMS) expect(normalizeEmblem({ name: entry.name })).toEqual({ name: entry.name })
  })

  it('only uses icons and sprites that exist', () => {
    for (const entry of EMBLEMS) {
      if (entry.kind === 'pixel')
        expect(pixelarticons.icons, entry.icon).toHaveProperty(entry.icon.replace('i-pixelarticons-', ''))
      else expect(SPRITES, entry.sprite).toHaveProperty(entry.sprite)
    }
  })

  it('has an English label for every emblem and nothing else', () => {
    expect(Object.keys(en.emblems).sort()).toEqual(EMBLEMS.map((e) => e.id).sort())
    expect(emblemLabelKey(EMBLEMS[0]!)).toBe(`emblems.${EMBLEMS[0]!.id}`)
  })

  it('covers the topics webrings are usually about', () => {
    for (const topic of [
      'art',
      'music',
      'linux',
      'games',
      'books',
      'cats',
      'pride',
      'photography',
      'poetry',
      'plants',
    ]) {
      expect(searchEmblems(topic, label).length, topic).toBeGreaterThan(0)
    }
  })
})

describe('searchEmblems', () => {
  it('matches word starts in ids, keywords and labels, ignoring case and accents', () => {
    expect(searchEmblems('', label)).toHaveLength(EMBLEMS.length)
    expect(searchEmblems('LIN', label).map((e) => e.id)).toContain('linux')
    expect(searchEmblems('floppy disk', label).map((e) => e.id)).toEqual(['floppy'])
    expect(searchEmblems('café', () => 'Café')[0]).toBeDefined()
    expect(searchEmblems('zzzz', label)).toEqual([])
  })
})

describe('suggestEmblems', () => {
  it('ranks emblems by how many words of the ring they match', () => {
    const ids = suggestEmblems('Cozy cat blogs about coffee', label).map((e) => e.id)
    expect(ids).toEqual(expect.arrayContaining(['cat', 'blog', 'coffee', 'cozy']))
    expect(ids.length).toBeLessThanOrEqual(6)
    expect(suggestEmblems('Linux and open source', label, 2).map((e) => e.id)).toEqual(['opensource', 'linux'])
  })

  it('ignores short words and empty text', () => {
    expect(suggestEmblems('a an of', label)).toEqual([])
    expect(suggestEmblems('', label)).toEqual([])
  })
})

describe('emblemColor', () => {
  it('prefers the chosen color, then the sprite color, then the ring', () => {
    expect(emblemColor({ name: 'sprite:cat', color: 'green' }, 'x')).toBe('green')
    expect(emblemColor({ name: 'sprite:cat' }, 'x')).toBe('pink')
    expect(emblemColor({ name: 'pixel:music' }, 'seed')).toBe(emblemColor(undefined, 'seed'))
    expect(findEmblem(undefined)).toBeUndefined()
    expect(findEmblem('pixel:nope')).toBeUndefined()
  })
})

describe('randomEmblem', () => {
  it('picks an emblem and a color from the random source', () => {
    expect(randomEmblem(() => 0)).toEqual({ name: EMBLEMS[0]!.name, color: 'pink' })
    expect(randomEmblem(() => 0.999)).toEqual({ name: EMBLEMS.at(-1)!.name, color: 'violet' })
  })
})
