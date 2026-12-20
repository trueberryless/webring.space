import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SPRITES, spriteToPaths } from '~/utils/sprites'

const LOGO = spriteToPaths(SPRITES.logo, { k: '#1b1035', a: '#3b82f6', w: '#fff' })

function paths(file: string) {
  const svg = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  return [...svg.matchAll(/<path\s+fill="([^"]+)"\s+d="([^"]+)"/g)].map(([, fill, d]) => ({ d, fill }))
}

describe('brand', () => {
  it('draws the favicon from the logo sprite', () => {
    expect(paths('public/webring.svg')).toEqual(LOGO)
  })

  it('draws the loading screen from the logo sprite', () => {
    expect(paths('app/spa-loading-template.html')).toEqual(LOGO)
  })
})
