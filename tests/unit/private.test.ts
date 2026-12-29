import { describe, expect, it } from 'vitest'
import {
  baseScopes,
  groupScopes,
  hasBlobScopes,
  hasPrivateScopes,
  privateScopes,
  scopes,
} from '~~/shared/atproto/collections'
import { FALLBACK_SCOPES } from '~~/shared/atproto/oauth'
import { parsePrivateUri, privatePath, privateRingView } from '~~/shared/webring/private'
import { nextTid } from '~~/shared/webring/tid'

const REF = { authority: 'did:plc:owner', skey: '3ring' }

describe('privateRingView', () => {
  it('lists the sites of every member, oldest first, once per site', () => {
    const view = privateRingView(REF, {
      ring: { name: 'Secret', joinPolicy: 'open', createdAt: 'T' },
      sites: [
        { repo: 'did:plc:b', rkey: 'b1', value: { url: 'https://b.test', title: 'B', createdAt: '2' } },
        { repo: 'did:plc:a', rkey: 'a1', value: { url: 'https://a.test', title: 'A', createdAt: '1' } },
        { repo: 'did:plc:a', rkey: 'a2', value: { url: 'https://www.a.test/', title: 'A again', createdAt: '3' } },
        { repo: 'did:plc:c', rkey: 'c1', value: { url: 'javascript:alert(1)' } },
      ],
    })
    expect(view).toMatchObject({
      uri: 'at:space/did:plc:owner/space.webring.private/3ring',
      did: 'did:plc:owner',
      rkey: '3ring',
      joinPolicy: 'invite',
      pending: [],
    })
    expect(view!.members.map((m) => [m.did, m.title])).toEqual([
      ['did:plc:a', 'A'],
      ['did:plc:b', 'B'],
    ])
    expect(view!.members[0]!.uri).toBe(
      'at:space/did:plc:owner/space.webring.private/3ring/did:plc:a/space.webring.site/a1',
    )
  })

  it('has no view without a ring record', () => {
    expect(privateRingView(REF, { ring: null, sites: [] })).toBeNull()
  })

  it('parses space URIs and builds page paths', () => {
    expect(parsePrivateUri('at:space/did:plc:owner/space.webring.private/3ring')).toEqual(REF)
    expect(parsePrivateUri('at:space/did:plc:owner/space.webring.vault/self')).toBeNull()
    expect(privatePath(REF)).toBe('/private/did:plc:owner/3ring')
  })
})

describe('private scopes', () => {
  it('asks for private spaces and can fall back without them', () => {
    expect(scopes).toEqual(expect.arrayContaining(privateScopes))
    expect(FALLBACK_SCOPES[0]).toEqual(scopes.filter((scope) => !groupScopes.includes(scope)))
    expect(FALLBACK_SCOPES[1]).not.toEqual(expect.arrayContaining(privateScopes))
    expect(FALLBACK_SCOPES[2]).toEqual(baseScopes)
  })

  it('names the space collections so the PDS can issue them without the published lexicons', () => {
    const spaceScopes = scopes.filter((scope) => scope.startsWith('space:'))
    expect(spaceScopes.length).toBeGreaterThan(0)
    for (const scope of spaceScopes) {
      const params = new URLSearchParams(scope.split('?')[1])
      expect(params.getAll('collection').length, scope).toBeGreaterThan(0)
    }
    expect(scopes).toContain(
      'space:space.webring.private?authority=*&collection=space.webring.ring&collection=space.webring.site',
    )
    expect(scopes.find((scope) => scope.startsWith('space:space.webring.vault'))).toContain(
      'collection=space.webring.preferences',
    )
  })

  it('detects granted scopes even when the PDS merges them', () => {
    expect(hasPrivateScopes(scopes.join(' '))).toBe(true)
    expect(
      hasPrivateScopes(
        'atproto space:space.webring.private?authority=did:plc:me&manage=create&manage=update&manage=delete space:space.webring.private?authority=*&collection=space.webring.ring&collection=space.webring.site',
      ),
    ).toBe(true)
    expect(
      hasPrivateScopes('atproto space:space.webring.private?manage=create,update,delete&authority=*&collection=*'),
    ).toBe(true)
    expect(hasPrivateScopes('atproto space:space.webring.private?manage=create,update,delete&authority=*')).toBe(false)
    expect(hasPrivateScopes('atproto space:space.webring.private?manage=create&authority=*')).toBe(false)
    expect(hasPrivateScopes('atproto space:space.webring.private?manage=create&manage=update&manage=delete')).toBe(
      false,
    )
    expect(hasPrivateScopes(null)).toBe(false)
  })
})

describe('blob scopes', () => {
  const TYPES = ['image/png', 'image/webp']

  it('asks to upload ring pictures, also without private spaces', () => {
    expect(scopes).toEqual(expect.arrayContaining(['blob:image/png', 'blob:image/webp']))
    expect(baseScopes).toEqual(expect.arrayContaining(['blob:image/png', 'blob:image/webp']))
    expect(hasBlobScopes(scopes.join(' '), TYPES)).toBe(true)
  })

  it('accepts wildcards and the accept spelling', () => {
    expect(hasBlobScopes('atproto blob:image/*', TYPES)).toBe(true)
    expect(hasBlobScopes('atproto blob:*/*', TYPES)).toBe(true)
    expect(hasBlobScopes('atproto blob?accept=image/png&accept=image/webp', TYPES)).toBe(true)
    expect(hasBlobScopes('atproto blob:image/png', TYPES)).toBe(false)
    expect(hasBlobScopes('atproto blob:video/*', TYPES)).toBe(false)
    expect(hasBlobScopes('atproto repo:space.webring.ring', TYPES)).toBe(false)
    expect(hasBlobScopes(undefined, TYPES)).toBe(false)
  })
})

describe('nextTid', () => {
  it('creates sortable unique record keys', () => {
    const a = nextTid()
    const b = nextTid()
    expect(a).toMatch(/^[2-7a-z]{13}$/)
    expect(b > a).toBe(true)
  })
})
