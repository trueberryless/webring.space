import { describe, expect, it, vi } from 'vitest'
import { parseHidden } from '~~/server/utils/hidden'
import type { RingStore } from '~~/server/utils/ring-store'
import { createMemoryStore } from '~~/server/utils/ring-store'
import { createRotation } from '~~/server/utils/rotation'
import type { LinkStatus } from '~~/shared/webring/links'
import type { Member, RingView } from '~~/shared/webring/ring'
import type { SiteCheck } from '~~/shared/webring/rotation'
import { applyResult, dueSites, linkedNeighbour, saveRing } from '~~/shared/webring/rotation'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const DID = 'did:plc:owner'
const KEY = `${DID}/r1`

function member(id: string): Member {
  return {
    uri: `at://did:plc:${id}/space.webring.site/s`,
    cid: 'c',
    did: `did:plc:${id}`,
    url: `https://${id}.test/`,
    title: id,
    joinedAt: '1',
  }
}

function setup(statuses: Record<string, LinkStatus>, options: { hidden?: string; store?: RingStore } = {}) {
  const members = Object.keys(statuses).map(member)
  const view = { did: DID, handle: 'owner.test', rkey: 'r1', members } as unknown as RingView
  const rings = {
    identity: vi.fn(async (id: string) => (id === 'owner.test' ? { did: DID, pds: 'https://pds.test' } : null)),
    ring: vi.fn(async (): Promise<RingView | null> => view),
    scan: vi.fn(async (_ring: unknown, url: string) => statuses[new URL(url).host.replace('.test', '')]!),
  }
  const clock = { now: 1_000_000 }
  const store = options.store ?? createMemoryStore()
  const rotation = createRotation(rings, store, parseHidden(options.hidden ?? ''), () => clock.now)
  const next = async (from: string) => (await rotation.hop(DID, 'r1', `https://${from}.test/`, 'next'))?.url
  return { clock, next, rings, rotation, statuses, store, view }
}

describe('applyResult', () => {
  const linked: SiteCheck = { checkedAt: 0, isLinked: true, status: 'found' }

  it('drops a site only after a second failed check hours later', () => {
    const first = applyResult(linked, 'missing', DAY)
    expect(first.isLinked).toBe(true)
    expect(applyResult(first, 'missing', DAY + HOUR).isLinked).toBe(true)
    expect(applyResult(first, 'missing', DAY + 3 * HOUR).isLinked).toBe(false)
  })

  it('keeps a site that is down for three days and forgives it once it is back', () => {
    const first = applyResult(linked, 'unreachable', 0)
    expect(applyResult(first, 'unreachable', 2 * DAY).isLinked).toBe(true)
    expect(applyResult(first, 'unreachable', 3 * DAY).isLinked).toBe(false)
    expect(applyResult(first, 'found', DAY)).toEqual({ checkedAt: DAY, isLinked: true, status: 'found' })
  })

  it('never links a site before its links were found', () => {
    expect(applyResult(undefined, 'missing', 0).isLinked).toBe(false)
    expect(applyResult(undefined, 'unreachable', 0).isLinked).toBe(false)
  })
})

describe('saveRing', () => {
  it('forgets the check of a site that moved to another address or left', () => {
    const a = member('a')
    const saved = saveRing([a, member('b')], null, [{ status: 'found', uri: a.uri, url: a.url }], 1)
    expect(saved.sites.map((site) => site.check?.isLinked)).toEqual([true, undefined])
    const moved = saveRing([{ ...a, url: 'https://new.test/' }], saved, [], 2)
    expect(moved.sites).toEqual([{ did: a.did, uri: a.uri, url: 'https://new.test/' }])
  })
})

describe('dueSites', () => {
  it('starts with the site of the visitor, then the target, then the oldest check', () => {
    const now = 10 * DAY
    const site = (id: string, checkedAt: number) => ({
      ...member(id),
      check: { checkedAt, isLinked: true, status: 'found' as const },
    })
    const sites = [site('a', 3), site('b', 1), site('c', 2), site('d', 4), site('new', now - HOUR)]
    const due = dueSites(sites, { current: sites[3]!.uri, limit: 3, now, target: sites[2]!.uri })
    expect(due.map(({ url }) => url)).toEqual(['https://d.test/', 'https://c.test/', 'https://b.test/'])
  })
})

describe('linkedNeighbour', () => {
  const sites = ['a', 'b', 'c', 'd'].map(member)
  const only =
    (...ids: string[]) =>
    (site: Member) =>
      ids.includes(site.title)
  const go = (from: string, direction: 'next' | 'prev' | 'random', linked: (site: Member) => boolean, random = 0) =>
    linkedNeighbour(sites, from && `https://${from}.test`, direction, linked, () => random)?.title

  it('skips sites without the links in both directions', () => {
    expect(go('b', 'next', only('a', 'd'))).toBe('d')
    expect(go('d', 'next', only('a', 'd'))).toBe('a')
    expect(go('b', 'prev', only('c', 'd'))).toBe('d')
    expect(go('d', 'prev', only('a', 'b'))).toBe('b')
  })

  it('starts at either end for visitors from elsewhere', () => {
    expect(go('', 'next', only('b', 'c'))).toBe('b')
    expect(go('elsewhere', 'prev', only('b', 'c'))).toBe('c')
  })

  it('never leads back to the same site', () => {
    expect(go('a', 'next', only('a'))).toBeUndefined()
    expect(go('a', 'prev', only('a'))).toBeUndefined()
    expect(go('a', 'random', only('a'))).toBeUndefined()
    expect(go('a', 'random', only('a', 'c', 'd'), 0.99)).toBe('d')
  })
})

describe('rotation', () => {
  it('answers without checking a site and skips the ones without links once they are checked', async () => {
    const { next, rings, rotation } = setup({ a: 'found', b: 'missing', c: 'found' })
    const hop = await rotation.hop('owner.test', 'r1', 'https://a.test/', 'next')
    expect(hop?.url).toBeNull()
    expect(rings.scan).not.toHaveBeenCalled()
    await hop!.refresh()
    expect(await next('a')).toBe('https://c.test/')
    expect(await next('b')).toBe('https://c.test/')
    expect(rings.ring).toHaveBeenCalledTimes(2)
  })

  it('adds a site as soon as a visitor comes from it with the links', async () => {
    const { clock, next, rings, rotation, statuses } = setup({ a: 'found', b: 'missing', c: 'found' })
    await rotation.refresh(DID, 'r1')
    statuses.b = 'found'
    rings.scan.mockClear()
    clock.now += 5 * 60 * 1000
    await (await rotation.hop(DID, 'r1', 'https://b.test/', 'next'))!.refresh()
    expect(rings.scan.mock.calls.map(([, url]) => url)).toEqual(['https://b.test/'])
    expect(await next('a')).toBe('https://b.test/')
  })

  it('waits between checks of the same site', async () => {
    const { clock, rings, rotation } = setup({ a: 'missing', b: 'found' })
    await rotation.refresh(DID, 'r1')
    rings.scan.mockClear()
    clock.now += 60 * 1000
    await (await rotation.hop(DID, 'r1', 'https://a.test/', 'next'))!.refresh()
    expect(rings.scan).not.toHaveBeenCalled()
  })

  it('shares one refresh between visitors who arrive together', async () => {
    const { rings, rotation } = setup({ a: 'found', b: 'found' })
    await Promise.all([rotation.refresh(DID, 'r1'), rotation.refresh(DID, 'r1')])
    expect(rings.scan).toHaveBeenCalledTimes(2)
  })

  it('follows people who join and leave', async () => {
    const { next, rotation, statuses, view } = setup({ a: 'found', b: 'found' })
    await rotation.refresh(DID, 'r1')
    statuses.c = 'found'
    view.members = [member('a'), member('c')]
    await rotation.refresh(DID, 'r1')
    expect(await next('a')).toBe('https://c.test/')
  })

  it('forgets a deleted ring', async () => {
    const { rings, rotation, store } = setup({ a: 'found', b: 'found' })
    await rotation.refresh(DID, 'r1')
    rings.ring.mockResolvedValue(null)
    await rotation.refresh(DID, 'r1')
    expect(await store.read(KEY)).toBeNull()
    expect((await rotation.hop(DID, 'r1', undefined, 'next'))?.url).toBeNull()
  })

  it('reads an old copy again but still uses it when the network is down', async () => {
    const { clock, next, rings, rotation, view } = setup({ a: 'found', b: 'found', c: 'found' })
    await rotation.refresh(DID, 'r1')
    clock.now += DAY
    view.members = [member('a'), member('c')]
    expect(await next('a')).toBe('https://c.test/')
    rings.ring.mockRejectedValue(new Error('down'))
    expect(await next('a')).toBe('https://b.test/')
  })

  it('leads to every site when the saved copy cannot be read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const store = { ...createMemoryStore(), read: vi.fn().mockRejectedValue(new Error('down')) }
    const { next, rotation, view } = setup({ a: 'found', b: 'missing' }, { store })
    expect(await next('a')).toBe('https://b.test/')
    expect(await rotation.withLinks(view)).toBe(view)
    await expect(rotation.refresh(DID, 'r1')).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalled()
  })

  it('never leads to hidden rings and accounts', async () => {
    const ring = setup({ a: 'found' }, { hidden: KEY })
    expect(await ring.rotation.hop(DID, 'r1', undefined, 'next')).toBeNull()
    const account = setup({ a: 'found', b: 'found', c: 'found' }, { hidden: 'did:plc:b' })
    await account.rotation.refresh(DID, 'r1')
    expect(await account.next('a')).toBe('https://c.test/')
    expect(await account.rotation.hop('nobody.test', 'r1', undefined, 'next')).toBeNull()
  })

  it('saves a check someone asked for and tells the ring page about it', async () => {
    const { next, rotation, view } = setup({ a: 'found', b: 'missing', c: 'missing' })
    await rotation.record('owner.test', 'r1', member('b').uri, { status: 'found', url: member('b').url }, true)
    await rotation.record(
      'owner.test',
      'r1',
      'at://did:plc:x/space.webring.site/s',
      { status: 'found', url: 'https://x.test/' },
      true,
    )
    expect(await next('a')).toBe('https://b.test/')
    await rotation.record('owner.test', 'r1', member('c').uri, { status: 'unreachable', url: member('c').url }, false)
    expect((await rotation.withLinks(view)).members.map(({ links }) => links)).toEqual([
      undefined,
      'found',
      'unreachable',
    ])
  })

  it('drops a check of an address that the site has left', async () => {
    const { rotation, store, view } = setup({ a: 'found' })
    const old = member('a')
    view.members = [{ ...old, url: 'https://new.test/' }]
    await rotation.record(DID, 'r1', old.uri, { status: 'missing', url: 'https://new.test/' }, true)
    await rotation.record(DID, 'r1', old.uri, { status: 'found', url: old.url }, false)
    expect((await store.read(KEY))?.sites[0]?.check?.status).toBe('missing')
  })

  it('survives a check that cannot be saved', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { rings, rotation } = setup({ a: 'found' })
    rings.ring.mockRejectedValue(new Error('down'))
    await rotation.record(DID, 'r1', member('a').uri, { status: 'found', url: member('a').url }, false)
    expect(warn).toHaveBeenCalledOnce()
  })
})
