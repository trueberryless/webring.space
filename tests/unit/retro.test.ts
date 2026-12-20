import { describe, expect, it } from 'vitest'
import { KONAMI_LENGTH, nextKonamiProgress } from '~/utils/konami'
import { PALETTE, formatScore, paletteColor } from '~/utils/palette'
import { SPRITES, spritePalette, spriteToPaths } from '~/utils/sprites'

const CODE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'B',
  'a',
]

function play(keys: readonly string[]): number {
  return keys.reduce((progress, key) => (progress === KONAMI_LENGTH ? progress : nextKonamiProgress(progress, key)), 0)
}

describe('sprites', () => {
  it('draws every sprite as a full rectangle of known colors', () => {
    const palette = { ...spritePalette(), b: 'body', s: 'shade' }
    for (const rows of Object.values(SPRITES)) {
      expect(new Set(rows.map((row) => row.length)).size).toBe(1)
      for (const char of rows.join('').replaceAll('.', '')) expect(palette).toHaveProperty(char)
    }
  })

  it('merges runs into one path per color and skips transparent pixels', () => {
    expect(spriteToPaths(['kkw', '.w.'], { k: 'ink', w: 'white' })).toEqual([
      { fill: 'ink', d: 'M0 0h2v1h-2z' },
      { fill: 'white', d: 'M2 0h1v1h-1zM1 1h1v1h-1z' },
    ])
  })

  it('tints the body color and its shade', () => {
    const palette = spritePalette('red')
    expect(palette.b).toBe('red')
    expect(palette.s).toContain('red')
  })
})

describe('palette helpers', () => {
  it('picks the same color for the same seed', () => {
    expect(paletteColor('at://a')).toBe(paletteColor('at://a'))
    expect(PALETTE).toContain(paletteColor('at://b'))
  })

  it('pads scores like an arcade counter', () => {
    expect(formatScore(7)).toBe('007')
    expect(formatScore(12, 2)).toBe('12')
    expect(formatScore(-3)).toBe('000')
    expect(formatScore(1234)).toBe('1234')
  })
})

describe('konami code', () => {
  it('completes on the full sequence, case insensitive', () => {
    expect(play(CODE)).toBe(KONAMI_LENGTH)
  })

  it('keeps going after an extra up and resets on a wrong key', () => {
    expect(play(['ArrowUp', ...CODE])).toBe(KONAMI_LENGTH)
    expect(play(['ArrowUp', 'ArrowUp', 'ArrowDown', 'x'])).toBe(0)
    expect(play(['ArrowUp', 'ArrowDown', 'ArrowUp'])).toBe(1)
  })
})
