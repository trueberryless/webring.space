import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SPRITES, spriteToPaths } from '~/utils/sprites'

const LOGO = spriteToPaths(SPRITES.logo, { k: '#1b1035', a: '#3b82f6', w: '#fff' })

function pngColorType(file: string) {
  return readFileSync(new URL(`../../public/${file}`, import.meta.url))[25]
}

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

  it('draws the social preview at the size the meta tags announce', () => {
    const png = readFileSync(new URL('../../public/og.png', import.meta.url))
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  })

  it('gives icons that the system crops or fills an opaque background', () => {
    expect(pngColorType('pwa-maskable-512x512.png')).toBe(2)
    expect(pngColorType('apple-touch-icon.png')).toBe(2)
  })

  it('never names or links the app this one started from', () => {
    const name = new RegExp(['sky', 'tick'].join(''), 'i')
    const root = new URL('../../', import.meta.url)
    const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
    const offenders = files.filter((file) => {
      const bytes = readFileSync(new URL(file, root))
      return !bytes.includes(0) && name.test(bytes.toString('utf8'))
    })
    expect(offenders).toEqual([])
  })
})
