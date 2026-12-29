import type { LinkStatus } from '../../shared/webring/links'
import type { Direction, RingView } from '../../shared/webring/ring'
import { findMember } from '../../shared/webring/ring'
import type { CheckResult, SavedRing, SavedSite } from '../../shared/webring/rotation'
import { dueSites, hasSameSites, linkedNeighbour, saveRing } from '../../shared/webring/rotation'
import type { Hidden } from './hidden'
import { mapLimit } from './map-limit'
import type { RingStore } from './ring-store'
import type { createRings } from './rings'

const MAX_AGE_MS = 24 * 60 * 60 * 1000
const MAX_CHECKS = 12

type Rings = Pick<ReturnType<typeof createRings>, 'identity' | 'ring' | 'scan'>

interface RefreshOptions {
  current?: string
  target?: string
}

export interface Hop {
  refresh: () => Promise<void>
  url: string | null
}

export function createRotation(rings: Rings, store: RingStore, hidden: Hidden, now: () => number = Date.now) {
  const running = new Map<string, Promise<void>>()

  async function hop(
    identifier: string,
    rkey: string,
    from: string | undefined,
    direction: Direction,
  ): Promise<Hop | null> {
    const did = identifier.startsWith('did:') ? identifier : (await rings.identity(identifier))?.did
    if (!did || hidden.ring(did, rkey)) return null

    const saved = await readSaved(did, rkey)
    const sites = (await currentSites(did, rkey, saved)).filter((site) => !hidden.account(site.did))
    const isLinked = (site: SavedSite) => saved === undefined || Boolean(site.check?.isLinked)
    const target = linkedNeighbour(sites, from, direction, isLinked)
    const current = sites[findMember(sites, from)]
    return {
      refresh: () => refresh(did, rkey, { current: current?.uri, target: target?.uri }),
      url: target?.url ?? null,
    }
  }

  async function withLinks(ring: RingView): Promise<RingView> {
    const saved = await readSaved(ring.did, ring.rkey)
    if (!saved) return ring
    const checks = new Map(saved.sites.map((site) => [`${site.uri} ${site.url}`, site.check]))
    return {
      ...ring,
      members: ring.members.map((member) => {
        const check = checks.get(`${member.uri} ${member.url}`)
        return check ? { ...member, links: check.isLinked ? 'found' : check.status } : member
      }),
    }
  }

  function refresh(did: string, rkey: string, options: RefreshOptions = {}): Promise<void> {
    const key = `${did}/${rkey}`
    const pending = running.get(key)
    if (pending) return pending
    const run = refreshRing(did, rkey, options)
      .catch((error: unknown) => console.warn(`[webring] \`${key}\` could not be refreshed.`, error))
      .finally(() => running.delete(key))
    running.set(key, run)
    return run
  }

  async function record(identifier: string, rkey: string, siteUri: string, status: LinkStatus, fresh: boolean) {
    try {
      const ring = await rings.ring(identifier, rkey, fresh)
      const member = ring?.members.find(({ uri }) => uri === siteUri)
      if (ring && member) await save(ring, [{ status, uri: member.uri, url: member.url }])
    } catch (error) {
      console.warn(`[webring] The check of \`${siteUri}\` could not be saved.`, error)
    }
  }

  async function refreshRing(did: string, rkey: string, { current, target }: RefreshOptions) {
    const ring = await rings.ring(did, rkey)
    if (!ring) return store.remove(`${did}/${rkey}`)

    const saved = await store.read(`${did}/${rkey}`)
    const { sites } = saveRing(ring.members, saved, [], now())
    const due = dueSites(sites, { current, limit: MAX_CHECKS, now: now(), target })
    const isCurrent = saved && now() - saved.savedAt < MAX_AGE_MS / 2 && hasSameSites(ring.members, saved)
    if (!due.length && isCurrent) return

    const results = await mapLimit(due, async ({ uri, url }) => ({ status: await rings.scan(ring, url), uri, url }))
    await save(ring, results)
  }

  function save(ring: RingView, results: readonly CheckResult[]) {
    return store.update(`${ring.did}/${ring.rkey}`, (saved) => saveRing(ring.members, saved, results, now()))
  }

  async function currentSites(did: string, rkey: string, saved: SavedRing | null | undefined): Promise<SavedSite[]> {
    if (saved && now() - saved.savedAt < MAX_AGE_MS) return saved.sites
    try {
      const ring = await rings.ring(did, rkey)
      return ring ? saveRing(ring.members, saved ?? null, [], now()).sites : []
    } catch (error) {
      if (saved) return saved.sites
      throw error
    }
  }

  async function readSaved(did: string, rkey: string): Promise<SavedRing | null | undefined> {
    try {
      return await store.read(`${did}/${rkey}`)
    } catch (error) {
      console.warn(`[webring] The saved sites of \`${did}/${rkey}\` could not be read.`, error)
      return undefined
    }
  }

  return { hop, record, refresh, withLinks }
}
