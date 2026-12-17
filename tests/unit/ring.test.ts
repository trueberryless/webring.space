import { describe, expect, it } from 'vitest'
import type { Member, SiteValue, Stored } from '~~/shared/webring/ring'
import {
  authorOf,
  findMember,
  httpUrl,
  membership,
  neighbour,
  normalizeAccept,
  normalizeBlock,
  normalizeRing,
  normalizeSite,
  ringUri,
  rkeyOf,
  siteKey,
} from '~~/shared/webring/ring'

const RING = ringUri('did:plc:owner', 'ring1')
const REF = { uri: RING, cid: 'cid-ring' }

function site(did: string, rkey: string, url: string, createdAt: string, ring = REF): Stored<SiteValue> {
  return {
    uri: `at://${did}/space.webring.site/${rkey}`,
    cid: `cid-${rkey}`,
    value: { ring, url, title: rkey, createdAt },
  }
}

function member(url: string, did = 'did:plc:x'): Member {
  return { uri: `at://${did}/space.webring.site/${url}`, cid: 'c', did, url, title: url, joinedAt: '2026-01-01' }
}

describe('normalizers', () => {
  it('reads a ring and defaults to an open policy', () => {
    expect(normalizeRing({ name: 'Cozy', homepage: 'ftp://x', joinPolicy: 'weird', createdAt: 'T' })).toEqual({
      name: 'Cozy',
      joinPolicy: 'open',
      createdAt: 'T',
    })
    expect(
      normalizeRing({
        name: 'Cozy',
        description: 'd',
        homepage: 'https://a.test',
        joinPolicy: 'approval',
        updatedAt: 'U',
      }),
    ).toMatchObject({ description: 'd', homepage: 'https://a.test/', joinPolicy: 'approval', updatedAt: 'U' })
    expect(normalizeRing({ name: '' })).toBeNull()
    expect(normalizeRing(null)).toBeNull()
  })

  it('reads a site and falls back to the host as its title', () => {
    expect(normalizeSite({ ring: REF, url: 'https://me.test/blog', createdAt: 'T' })).toEqual({
      ring: REF,
      url: 'https://me.test/blog',
      title: 'me.test',
      createdAt: 'T',
    })
    expect(
      normalizeSite({ ring: REF, url: 'https://me.test', title: 'Me', description: 'hi', updatedAt: 'U' }),
    ).toMatchObject({ title: 'Me', description: 'hi', updatedAt: 'U' })
    expect(normalizeSite({ ring: REF, url: 'javascript:alert(1)' })).toBeNull()
    expect(normalizeSite({ ring: { uri: RING }, url: 'https://me.test' })).toBeNull()
  })

  it('reads accepts and blocks', () => {
    expect(normalizeAccept({ ring: REF, site: REF, createdAt: 'T' })).toEqual({ ring: REF, site: REF, createdAt: 'T' })
    expect(normalizeAccept({ ring: REF })).toBeNull()
    expect(normalizeBlock({ ring: REF, subject: 'did:plc:bad' })).toMatchObject({ subject: 'did:plc:bad' })
    expect(normalizeBlock({ ring: REF, subject: 'bad.test' })).toBeNull()
  })

  it('accepts only http and https addresses', () => {
    expect(httpUrl(' https://a.test ')).toBe('https://a.test/')
    expect(httpUrl('http://a.test')).toBe('http://a.test/')
    expect(httpUrl('mailto:a@b.c')).toBeUndefined()
    expect(httpUrl('not a url')).toBeUndefined()
    expect(httpUrl(3)).toBeUndefined()
  })

  it('splits AT URIs', () => {
    expect(authorOf(RING)).toBe('did:plc:owner')
    expect(rkeyOf(RING)).toBe('ring1')
  })
})

describe('membership', () => {
  const base = { ringUri: RING, ownerDid: 'did:plc:owner', accepts: [], blocks: [] }

  it('lists every site of an open ring in the order people joined', () => {
    const { members, pending } = membership({
      ...base,
      joinPolicy: 'open',
      sites: [
        site('did:plc:b', 'b', 'https://b.test', '2026-02-01'),
        site('did:plc:a', 'a', 'https://a.test', '2026-01-01'),
      ],
    })
    expect(members.map((m) => m.url)).toEqual(['https://a.test', 'https://b.test'])
    expect(pending).toEqual([])
  })

  it('keeps sites of an approval ring pending until the owner accepts them', () => {
    const accepted = site('did:plc:a', 'a', 'https://a.test', '2026-01-01')
    const { members, pending } = membership({
      ...base,
      joinPolicy: 'approval',
      accepts: [{ ring: REF, site: { uri: accepted.uri, cid: accepted.cid }, createdAt: 'T' }],
      sites: [
        accepted,
        site('did:plc:b', 'b', 'https://b.test', '2026-02-01'),
        site('did:plc:owner', 'o', 'https://owner.test', '2026-03-01'),
      ],
    })
    expect(members.map((m) => m.did)).toEqual(['did:plc:a', 'did:plc:owner'])
    expect(pending.map((m) => m.did)).toEqual(['did:plc:b'])
  })

  it('hides blocked accounts, other rings and duplicate records of the same site', () => {
    const result = membership({
      ...base,
      joinPolicy: 'open',
      blocks: [{ ring: REF, subject: 'did:plc:bad', createdAt: 'T' }],
      sites: [
        site('did:plc:bad', 'x', 'https://bad.test', '2026-01-01'),
        site('did:plc:a', 'other', 'https://a.test', '2026-01-01', { uri: 'at://x/space.webring.ring/y', cid: 'c' }),
        site('did:plc:a', 'late', 'https://www.a.test/', '2026-05-01'),
        site('did:plc:a', 'early', 'https://a.test', '2026-02-01'),
      ],
    })
    expect(result.members.map((m) => m.uri)).toEqual(['at://did:plc:a/space.webring.site/early'])
    expect(result.blocked).toEqual(['did:plc:bad'])
  })
})

describe('finding the current site', () => {
  const members = [member('https://a.test'), member('https://b.test/blog'), member('https://b.test')]

  it('ignores www, trailing slashes and index pages', () => {
    expect(siteKey('https://www.A.test/index.html')).toBe('a.test')
    expect(siteKey('nope')).toBe('nope')
    expect(findMember(members, 'https://a.test/')).toBe(0)
  })

  it('picks the most specific site for a page deeper in it', () => {
    expect(findMember(members, 'https://b.test/blog/post-1')).toBe(1)
    expect(findMember(members, 'https://b.test/about')).toBe(2)
    expect(findMember(members, 'https://c.test')).toBe(-1)
    expect(findMember(members, undefined)).toBe(-1)
  })
})

describe('neighbour', () => {
  const members = [member('https://a.test'), member('https://b.test'), member('https://c.test')]

  it('goes around the ring in both directions', () => {
    expect(neighbour(members, 'https://a.test', 'next')?.url).toBe('https://b.test')
    expect(neighbour(members, 'https://c.test', 'next')?.url).toBe('https://a.test')
    expect(neighbour(members, 'https://a.test', 'prev')?.url).toBe('https://c.test')
  })

  it('starts at either end when the visitor came from somewhere else', () => {
    expect(neighbour(members, 'https://elsewhere.test', 'next')?.url).toBe('https://a.test')
    expect(neighbour(members, undefined, 'prev')?.url).toBe('https://c.test')
  })

  it('never picks the current site at random unless it is the only one', () => {
    expect(neighbour(members, 'https://a.test', 'random', () => 0)?.url).toBe('https://b.test')
    expect(neighbour(members, 'https://a.test', 'random', () => 0.99)?.url).toBe('https://c.test')
    expect(neighbour([members[0]!], 'https://a.test', 'random', () => 0)?.url).toBe('https://a.test')
  })

  it('has nowhere to go in an empty ring', () => {
    expect(neighbour([], 'https://a.test', 'next')).toBeNull()
  })
})

describe('private sites and policies', () => {
  it('reads sites without a ring inside a private ring', () => {
    expect(normalizeSite({ url: 'https://me.test' }, { private: true })).toMatchObject({ url: 'https://me.test/' })
    expect(normalizeSite({ ring: REF, url: 'https://me.test' }, { private: true })).not.toHaveProperty('ring')
    expect(normalizeSite({ url: 'https://me.test' })).toBeNull()
  })

  it('keeps the invite policy and only the webring.space directory', () => {
    expect(normalizeRing({ name: 'R', joinPolicy: 'invite' })?.joinPolicy).toBe('invite')
    expect(normalizeRing({ name: 'R', directory: 'https://webring.space' })?.directory).toBe('https://webring.space')
    expect(normalizeRing({ name: 'R', directory: 'https://other.test' })).not.toHaveProperty('directory')
  })
})
