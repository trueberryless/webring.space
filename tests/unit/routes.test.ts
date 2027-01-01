import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Member } from '~~/shared/webring/ring'
import { png } from '../support/images'

interface FakeEvent {
  params: Record<string, string>
  query: Record<string, string>
  headers: Record<string, string>
  response: Record<string, string>
  waitUntil: (promise: Promise<unknown>) => void
}

const appview = vi.hoisted(() => ({
  ring: vi.fn(),
  links: vi.fn(),
  listRings: vi.fn(),
  actor: vi.fn(),
  identity: vi.fn(),
  blob: vi.fn(),
}))
const privateRing = vi.hoisted(() => vi.fn())
const rotation = vi.hoisted(() => ({ hop: vi.fn(), record: vi.fn(), refresh: vi.fn(), withLinks: vi.fn() }))

vi.mock('nitro/h3', () => {
  class HTTPError extends Error {
    status: number
    constructor(input: { status: number; message: string }) {
      super(input.message)
      this.status = input.status
    }
  }
  return {
    HTTPError,
    defineEventHandler: (fn: unknown) => fn,
    getRouterParam: (e: FakeEvent, name: string) => e.params[name],
    getQuery: (e: FakeEvent) => e.query,
    getRequestHeader: (e: FakeEvent, name: string) => e.headers[name],
    setResponseHeaders: (e: FakeEvent, headers: Record<string, string>) => Object.assign(e.response, headers),
    redirect: (location: string, status: number) => ({ location, status }),
  }
})

vi.mock('~~/server/utils/network', () => ({ createNetwork: () => ({}) }))
vi.mock('~~/server/utils/rings', () => ({ createRings: () => appview }))
vi.mock('~~/server/utils/rotation', () => ({ createRotation: () => rotation }))
vi.mock('~~/server/utils/private', () => ({ createPrivateRings: () => ({ ring: privateRing }) }))
vi.mock('~~/server/utils/space-reader', () => ({ createSpaceSource: () => null }))
vi.mock('nitro/runtime-config', () => ({ useRuntimeConfig: () => ({}) }))

function event(params: Record<string, string>, query: Record<string, string> = {}, headers = {}): FakeEvent {
  return { params, query, headers, response: {}, waitUntil: vi.fn() }
}

function member(url: string): Member {
  return { uri: `at://x/space.webring.site/${url}`, cid: 'c', did: 'did:plc:x', url, title: url, joinedAt: '1' }
}

type Handler = (e: FakeEvent) => Promise<unknown>
const load = async (path: string) => (await import(path)).default as Handler

beforeEach(() => {
  appview.ring.mockResolvedValue({ members: [member('https://a.test/'), member('https://b.test/')] })
  appview.listRings.mockResolvedValue([])
  rotation.withLinks.mockImplementation(async (ring: unknown) => ring)
  appview.actor.mockResolvedValue({ did: 'did:plc:x', rings: [], joined: [] })
  appview.identity.mockResolvedValue({ did: 'did:plc:x', handle: 'x.test', pds: 'https://pds.test' })
  privateRing.mockResolvedValue({ members: [member('https://a.test/'), member('https://b.test/')] })
})

afterEach(() => vi.clearAllMocks())

describe('go route', () => {
  const go = () => load('../../server/routes/go/[actor]/[rkey]/[direction].get')

  it('sends visitors on and refreshes the ring after the response', async () => {
    const refreshed = Promise.resolve()
    const refresh = vi.fn(() => refreshed)
    rotation.hop.mockResolvedValueOnce({ refresh, url: 'https://b.test/' })
    const e = event({ actor: 'did:plc:owner', rkey: 'r1', direction: 'next' }, { from: 'https://a.test' })
    expect(await (await go())(e)).toEqual({ location: 'https://b.test/', status: 302 })
    expect(rotation.hop).toHaveBeenCalledWith('did:plc:owner', 'r1', 'https://a.test', 'next')
    expect(e.waitUntil).toHaveBeenCalledWith(refreshed)
    expect(e.response['cache-control']).toBe('no-store')
  })

  it('falls back to the referrer and to the ring page', async () => {
    const handler = await go()
    const page = { location: '/ring/owner.test/r1', status: 302 }
    const params = { actor: 'owner.test', rkey: 'r1', direction: 'prev' }
    rotation.hop.mockResolvedValueOnce({ refresh: vi.fn(), url: null })
    expect(await handler(event(params, {}, { referer: 'https://b.test/x' }))).toEqual(page)
    expect(rotation.hop).toHaveBeenCalledWith('owner.test', 'r1', 'https://b.test/x', 'prev')
    expect(await handler(event({ ...params, direction: 'sideways' }))).toEqual(page)
    rotation.hop.mockResolvedValueOnce(null)
    expect(await handler(event(params))).toEqual(page)
    rotation.hop.mockRejectedValueOnce(new Error('down'))
    expect(await handler(event(params))).toEqual(page)
  })

  it('rejects malformed actors and record keys', async () => {
    const handler = await go()
    await expect(handler(event({ actor: 'not a handle', rkey: 'r1', direction: 'next' }))).rejects.toThrow('handle')
    await expect(handler(event({ actor: 'owner.test', rkey: 'a/b', direction: 'next' }))).rejects.toThrow('record key')
  })
})

describe('api routes', () => {
  it('returns the directory with CDN caching', async () => {
    const e = event({})
    expect(await (await load('../../server/api/rings.get'))(e)).toEqual({ rings: [] })
    expect(e.response['netlify-cdn-cache-control']).toContain('s-maxage=30, stale-while-revalidate=60')
    expect(appview.listRings).toHaveBeenCalledWith(false)
  })

  it('skips every cache when fresh data is asked for', async () => {
    const e = event({ actor: '@owner.test', rkey: 'r1' }, { fresh: '1' })
    await (
      await load('../../server/api/rings/[actor]/[rkey].get')
    )(e)
    expect(appview.ring).toHaveBeenCalledWith('owner.test', 'r1', true)
    expect(rotation.refresh).toHaveBeenCalledOnce()
    expect(e.response['cache-control']).toBe('no-store')
  })

  it('limits how often one client can ask for fresh data', async () => {
    const handler = await load('../../server/api/rings.get')
    const ask = async (client: string) => {
      const e = event({}, { fresh: '1' }, { 'x-nf-client-connection-ip': client })
      await handler(e)
      expect(e.response['cache-control']).toBe('no-store')
    }
    for (let i = 0; i < 31; i++) await ask('203.0.113.1')
    expect(appview.listRings.mock.calls.filter(([fresh]) => fresh)).toHaveLength(30)
    await ask('203.0.113.2')
    expect(appview.listRings).toHaveBeenLastCalledWith(true)
  })

  it('answers 404 for missing rings and accounts', async () => {
    appview.ring.mockResolvedValueOnce(null)
    appview.actor.mockResolvedValueOnce(null)
    await expect(
      (await load('../../server/api/rings/[actor]/[rkey].get'))(event({ actor: 'a.test', rkey: 'r' })),
    ).rejects.toMatchObject({
      status: 404,
    })
    await expect((await load('../../server/api/actors/[actor].get'))(event({ actor: 'a.test' }))).rejects.toMatchObject(
      {
        status: 404,
      },
    )
  })

  it('returns an account', async () => {
    const e = event({ actor: 'did:plc:x' })
    expect(await (await load('../../server/api/actors/[actor].get'))(e)).toMatchObject({ did: 'did:plc:x' })
    expect(e.response['netlify-cdn-cache-control']).toContain('s-maxage=60')
  })
})

describe('links route', () => {
  const links = () => load('../../server/api/rings/[actor]/[rkey]/links.get')
  const params = { actor: 'owner.test', rkey: 'r1' }
  const site = 'at://did:plc:x/space.webring.site/s1'

  it('returns the status of a site', async () => {
    appview.links.mockResolvedValueOnce({ status: 'found', url: 'https://a.test/' })
    const e = event(params, { site })
    expect(await (await links())(e)).toEqual({ status: 'found' })
    expect(appview.links).toHaveBeenCalledWith('owner.test', 'r1', site, false)
    expect(rotation.record).toHaveBeenCalledWith(
      'owner.test',
      'r1',
      site,
      { status: 'found', url: 'https://a.test/' },
      false,
    )
    expect(e.response['netlify-cdn-cache-control']).toContain('s-maxage=300')
  })

  it('accepts sites in the space of a group ring', async () => {
    appview.links.mockResolvedValueOnce({ status: 'missing', url: 'https://a.test/' })
    const groupSite = 'at:space/did:plc:group/space.webring.group/r1/did:plc:x/space.webring.site/s1'
    expect(await (await links())(event(params, { site: groupSite }))).toEqual({ status: 'missing' })
    expect(appview.links).toHaveBeenCalledWith('owner.test', 'r1', groupSite, false)
  })

  it('only accepts site records of the ring', async () => {
    const handler = await links()
    const queries: Record<string, string>[] = [
      {},
      { site: 'https://a.test/' },
      { site: 'at://did:plc:x/space.webring.ring/r1' },
      { site: 'at:space/did:plc:group/space.webring.private/r1/did:plc:x/space.webring.site/s1' },
    ]
    for (const query of queries) {
      await expect(handler(event(params, query))).rejects.toMatchObject({ status: 400 })
    }
    appview.links.mockResolvedValueOnce(null)
    await expect(handler(event(params, { site }))).rejects.toMatchObject({ status: 404 })
  })
})

describe('private go route', () => {
  const go = () => load('../../server/routes/go/private/[did]/[rkey]/[direction].get')

  it('sends visitors around a private ring', async () => {
    const e = event({ did: 'did:plc:owner', rkey: '3ring', direction: 'next' }, { from: 'https://b.test' })
    expect(await (await go())(e)).toEqual({ location: 'https://a.test/', status: 302 })
    expect(privateRing).toHaveBeenCalledWith({ authority: 'did:plc:owner', skey: '3ring' })
  })

  it('falls back to the members-only page', async () => {
    const handler = await go()
    expect(await handler(event({ did: 'did:plc:owner', rkey: '3ring', direction: 'up' }))).toEqual({
      location: '/private/did:plc:owner/3ring',
      status: 302,
    })
    privateRing.mockRejectedValueOnce(new Error('no access'))
    expect(await handler(event({ did: 'did:plc:owner', rkey: '3ring', direction: 'random' }))).toEqual({
      location: '/private/did:plc:owner/3ring',
      status: 302,
    })
    await expect(handler(event({ did: 'owner.test', rkey: '3ring', direction: 'next' }))).rejects.toThrow('DID')
  })
})

describe('identity route', () => {
  it('resolves a handle to a DID', async () => {
    const handler = await load('../../server/api/identity/[actor].get')
    expect(await handler(event({ actor: 'x.test' }))).toEqual({ did: 'did:plc:x', handle: 'x.test' })
    appview.identity.mockResolvedValueOnce({ did: 'did:plc:y', pds: 'https://pds.test' })
    expect(await handler(event({ actor: 'did:plc:y' }))).toEqual({ did: 'did:plc:y' })
    appview.identity.mockResolvedValueOnce(null)
    await expect(handler(event({ actor: 'nobody.test' }))).rejects.toMatchObject({ status: 404 })
  })
})

describe('icon route', () => {
  const CID = 'bafkreibme22gw2h7y2h7tg2fhqotaqjucnbc24deqo72b6mkl2egezxhvy'
  const icon = () => load('../../server/routes/icon/[did]/[cid].get')

  it('serves ring pictures from the PDS with long caching', async () => {
    const bytes = png()
    appview.blob.mockResolvedValueOnce({ bytes, type: 'application/octet-stream' })
    const e = event({ did: 'did:plc:x', cid: CID })
    expect(await (await icon())(e)).toBe(bytes)
    expect(appview.blob).toHaveBeenCalledWith(expect.objectContaining({ did: 'did:plc:x' }), CID)
    expect(e.response).toMatchObject({
      'content-type': 'image/png',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    })
    expect(e.response['content-security-policy']).toContain("default-src 'none'")
  })

  it('refuses anything that is not a PNG or WebP picture', async () => {
    const handler = await icon()
    appview.blob.mockResolvedValueOnce({ bytes: new TextEncoder().encode('<svg onload=alert(1)>'), type: 'image/png' })
    await expect(handler(event({ did: 'did:plc:x', cid: CID }))).rejects.toMatchObject({ status: 404 })
    appview.blob.mockResolvedValueOnce(null)
    await expect(handler(event({ did: 'did:plc:x', cid: CID }))).rejects.toMatchObject({ status: 404 })
    appview.identity.mockResolvedValueOnce(null)
    await expect(handler(event({ did: 'did:plc:x', cid: CID }))).rejects.toMatchObject({ status: 404 })
    appview.blob.mockRejectedValueOnce(new Error('down'))
    await expect(handler(event({ did: 'did:plc:x', cid: CID }))).rejects.toMatchObject({ status: 404 })
  })

  it('rejects malformed DIDs and CIDs', async () => {
    const handler = await icon()
    await expect(handler(event({ did: 'did:plc:x', cid: '../secret' }))).rejects.toMatchObject({ status: 400 })
    await expect(handler(event({ did: 'nobody', cid: CID }))).rejects.toThrow('DID')
  })
})
