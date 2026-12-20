import { describe, expect, it } from 'vitest'
import { iconBlob, iconPath, isCid, normalizeEmblem, normalizeIcon } from '~~/shared/webring/icon'
import { privateRingView } from '~~/shared/webring/private'
import { normalizeRing } from '~~/shared/webring/ring'

const CID = 'bafkreibme22gw2h7y2h7tg2fhqotaqjucnbc24deqo72b6mkl2egezxhvy'

describe('normalizeIcon', () => {
  it('reads blob refs in every encoding', () => {
    const expected = { cid: CID, mimeType: 'image/png', size: 120 }
    expect(normalizeIcon({ $type: 'blob', ref: { $link: CID }, mimeType: 'image/png', size: 120 })).toEqual(expected)
    expect(normalizeIcon({ ref: { toString: () => CID }, mimeType: 'image/png', size: 120 })).toEqual(expected)
    expect(normalizeIcon({ cid: CID, mimeType: 'image/webp' })).toEqual({ cid: CID, mimeType: 'image/webp' })
  })

  it('drops pictures it would not serve', () => {
    expect(normalizeIcon({ ref: { $link: CID }, mimeType: 'image/svg+xml', size: 1 })).toBeUndefined()
    expect(normalizeIcon({ ref: { $link: 'not a cid' }, mimeType: 'image/png', size: 1 })).toBeUndefined()
    expect(normalizeIcon({ ref: 42, mimeType: 'image/png' })).toBeUndefined()
    expect(normalizeIcon('image')).toBeUndefined()
    expect(normalizeIcon(null)).toBeUndefined()
  })
})

describe('normalizeEmblem', () => {
  it('keeps well formed names and known colors', () => {
    expect(normalizeEmblem({ name: 'sprite:heart', color: 'pink' })).toEqual({ name: 'sprite:heart', color: 'pink' })
    expect(normalizeEmblem({ name: 'pixel:music', color: 'chartreuse' })).toEqual({ name: 'pixel:music' })
    expect(normalizeEmblem({ name: '<script>' })).toBeUndefined()
    expect(normalizeEmblem({ name: 'pixel:' })).toBeUndefined()
    expect(normalizeEmblem({ color: 'pink' })).toBeUndefined()
    expect(normalizeEmblem(undefined)).toBeUndefined()
  })
})

describe('icon helpers', () => {
  it('builds the blob ref and the proxy path', () => {
    expect(iconBlob({ cid: CID, mimeType: 'image/webp', size: 9 })).toEqual({
      $type: 'blob',
      ref: { $link: CID },
      mimeType: 'image/webp',
      size: 9,
    })
    expect(iconBlob({ cid: CID, mimeType: 'image/png' }).size).toBe(0)
    expect(iconPath('did:plc:owner', CID)).toBe(`/icon/did%3Aplc%3Aowner/${CID}`)
    expect(isCid(CID)).toBe(true)
    expect(isCid('../../etc/passwd')).toBe(false)
  })
})

describe('rings with icons', () => {
  const raw = {
    name: 'Cozy',
    joinPolicy: 'open',
    icon: { $type: 'blob', ref: { $link: CID }, mimeType: 'image/png', size: 5 },
    emblem: { name: 'sprite:cat', color: 'violet' },
  }

  it('keeps the picture and the emblem of public rings', () => {
    expect(normalizeRing(raw)).toMatchObject({
      icon: { cid: CID, mimeType: 'image/png', size: 5 },
      emblem: { name: 'sprite:cat', color: 'violet' },
    })
    expect(normalizeRing({ name: 'Plain', icon: 'x', emblem: 3 })).not.toHaveProperty('icon')
  })

  it('drops pictures from private rings, which cannot show them to members only', () => {
    const view = privateRingView({ authority: 'did:plc:owner', skey: '3ring' }, { ring: raw, sites: [] })
    expect(view).not.toHaveProperty('icon')
    expect(view?.emblem).toEqual({ name: 'sprite:cat', color: 'violet' })
  })
})
