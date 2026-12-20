import { describe, expect, it } from 'vitest'
import { KONAMI_LENGTH, nextKonamiProgress } from '~/utils/konami'
import { PALETTE, formatScore, paletteColor } from '~/utils/palette'
import {
  SPRITES,
  mirrorSprite,
  spritePalette,
  spriteToOutlinePath,
  spriteToPaths,
  spriteToTilePaths,
  spriteToTrailPath,
} from '~/utils/sprites'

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

  it('keeps enough color besides the ink outline to stay visible on the night sky', () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
      const pixels = [...rows.join('')].filter((char) => char !== '.')
      const colored = pixels.filter((char) => char !== 'k').length / pixels.length
      expect(colored, name).toBeGreaterThanOrEqual(0.35)
    }
  })

  it('merges runs into one path per color and skips transparent pixels', () => {
    expect(spriteToPaths(['kkw', '.w.'], { k: 'ink', w: 'white' })).toEqual([
      { fill: 'ink', d: 'M0 0h2v1h-2z' },
      { fill: 'white', d: 'M2 0h1v1h-1zM1 1h1v1h-1z' },
    ])
  })

  it('lays each pixel on its own tile and leaves the grout on the top and left free', () => {
    expect(spriteToTilePaths(['k.', '.w'], { k: 'ink', w: 'white' }, 0.25)).toEqual([
      { fill: 'ink', d: 'M0.25 0.25h0.75v0.75h-0.75z' },
      { fill: 'white', d: 'M1.25 1.25h0.75v0.75h-0.75z' },
    ])
  })

  it('mirrors a sprite row by row', () => {
    expect(mirrorSprite(['kw.', '.pk'])).toEqual(['.wk', 'kp.'])
  })

  it('outlines the silhouette one pixel wide, corners included', () => {
    expect(spriteToOutlinePath(['k.', '..', '.k'])).toBe(
      'M-1 -1h3v1h-3zM-1 0h3v1h-3zM-1 1h4v1h-4zM0 2h3v1h-3zM0 3h3v1h-3z',
    )
  })

  it('draws speed lines behind every sprite without touching its outline or shadow', () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
      const outline = pathCells(spriteToOutlinePath(rows))
      const taken = new Set([...outline, ...[...outline].map((cell) => shiftCell(cell, 1, 1))])
      for (const side of ['left', 'right'] as const) {
        const trail = spriteToTrailPath(rows, side)
        const cells = pathCells(trail.d)
        expect(cells.size, `${name} ${side}`).toBeGreaterThan(0)
        for (const cell of cells) expect(taken.has(cell), `${name} ${side} ${cell}`).toBe(false)
        for (const cell of cells) {
          const [x, y] = cell.split(',').map(Number)
          const pixels = [...rows[y!]!].flatMap((char, index) => (char === '.' ? [] : [index]))
          if (side === 'left') expect(x).toBeLessThan(Math.min(...pixels))
          else expect(x).toBeGreaterThan(Math.max(...pixels))
          expect(x).toBeGreaterThanOrEqual(trail.minX)
          expect(x).toBeLessThan(trail.maxX)
        }
      }
    }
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

function pathCells(d: string): Set<string> {
  const cells = new Set<string>()
  for (const [, x, y, length] of d.matchAll(/M(-?\d+) (-?\d+)h(\d+)/g)) {
    for (let offset = 0; offset < Number(length); offset++) cells.add(`${Number(x) + offset},${y}`)
  }
  return cells
}

function shiftCell(cell: string, dx: number, dy: number) {
  const [x, y] = cell.split(',').map(Number)
  return `${x! + dx},${y! + dy}`
}
