import type { ActorView, JoinedRing, RingSummary, RingView, SiteValue, Stored } from '../../shared/webring/ring'
import {
  authorOf,
  membership,
  normalizeAccept,
  normalizeBlock,
  normalizeRing,
  normalizeSite,
  DIRECTORY_URL,
  ringUri,
  rkeyOf,
} from '../../shared/webring/ring'
import type { LinkStatus } from '../../shared/webring/links'
import { hasRingLinks, webringPages } from '../../shared/webring/links'
import { createCache } from './cache'
import { blockedAccounts, groupMembers, parseGroupSiteUri } from '../../shared/webring/group'
import type { GroupSource } from './group-space'
import type { Hidden } from './hidden'
import { parseHidden } from './hidden'
import { mapLimit } from './map-limit'
import type { Identity, Network, Page } from './network'

export interface CheckedLinks {
  status: LinkStatus
  url: string
}

const RING = 'space.webring.ring'
const SITE = 'space.webring.site'
const ACCEPT = 'space.webring.accept'
const BLOCK = 'space.webring.block'
const SITE_SOURCE = `${SITE}:ring.uri`
const DIRECTORY_SOURCE = `${RING}:directory`
const RING_TTL_MS = 60 * 1000
const SUMMARY_TTL_MS = 5 * 60 * 1000
const LINKS_TTL_MS = 5 * 60 * 1000

function summarize(ring: RingView): RingSummary {
  return {
    uri: ring.uri,
    did: ring.did,
    rkey: ring.rkey,
    ...(ring.handle ? { handle: ring.handle } : {}),
    name: ring.name,
    ...(ring.description ? { description: ring.description } : {}),
    ...(ring.icon ? { icon: ring.icon } : {}),
    ...(ring.emblem ? { emblem: ring.emblem } : {}),
    joinPolicy: ring.joinPolicy,
    createdAt: ring.createdAt,
    memberCount: ring.members.length,
  }
}

const NO_GROUPS: GroupSource = { read: async () => [] }

export function createRings(network: Network, hidden: Hidden = parseHidden(''), groups: GroupSource = NO_GROUPS) {
  const identities = createCache<Identity | null>(RING_TTL_MS)
  const rings = createCache<RingView | null>(RING_TTL_MS)
  const summaries = createCache<RingSummary | null>(SUMMARY_TTL_MS)
  const links = createCache<CheckedLinks | null>(LINKS_TTL_MS)

  function identity(identifier: string, fresh = false) {
    return identities.get(identifier, () => network.resolveIdentity(identifier), fresh)
  }

  async function handlesOf(dids: readonly string[]): Promise<Map<string, string>> {
    const unique = [...new Set(dids)]
    const resolved = await mapLimit(unique, (did) => identity(did).catch(() => null))
    return new Map(resolved.flatMap((id) => (id?.handle ? [[id.did, id.handle] as const] : [])))
  }

  async function sitesOf(uri: string): Promise<Stored<SiteValue>[]> {
    const links = (await network.backlinks(uri, SITE_SOURCE)).filter((link) => !hidden.account(link.did))
    const records = await mapLimit(links, (link) =>
      network.getRecord(`at://${link.did}/${link.collection}/${link.rkey}`).catch(() => null),
    )
    return records.flatMap((record) => {
      const value = record ? normalizeSite(record.value) : null
      return record && value && authorOf(record.uri).startsWith('did:') ? [{ ...record, value }] : []
    })
  }

  async function loadRing(identifier: string, rkey: string, fresh: boolean): Promise<RingView | null> {
    const owner = await identity(identifier, fresh)
    if (!owner || hidden.ring(owner.did, rkey)) return null
    const uri = ringUri(owner.did, rkey)
    const record = await network.getRecord(uri)
    const value = record ? normalizeRing(record.value) : null
    if (!record || !value) return null

    if (value.joinPolicy === 'group') {
      const [records, blocks, groupHost] = await Promise.all([
        groups.read({ authority: owner.did, skey: rkey }),
        network.listRecords(owner, BLOCK),
        network.describeHost(owner.pds).catch(() => null),
      ])
      const blocked = blockedAccounts(uri, blocks)
      return {
        uri,
        cid: record.cid,
        did: owner.did,
        rkey,
        ...(owner.handle ? { handle: owner.handle } : {}),
        ...value,
        ...(groupHost ? { groupHost } : {}),
        members: groupMembers({ authority: owner.did, skey: rkey }, records).filter(
          (member) => !blocked.includes(member.did) && !hidden.account(member.did),
        ),
        pending: [],
        blocked,
      }
    }

    const [sites, accepts, blocks] = await Promise.all([
      sitesOf(uri),
      value.joinPolicy === 'open' ? [] : network.listRecords(owner, ACCEPT),
      network.listRecords(owner, BLOCK),
    ])
    const people = membership({
      ringUri: uri,
      ownerDid: owner.did,
      joinPolicy: value.joinPolicy,
      sites,
      accepts: accepts.flatMap((r) => normalizeAccept(r.value) ?? []),
      blocks: blocks.flatMap((r) => normalizeBlock(r.value) ?? []),
    })

    return {
      uri,
      cid: record.cid,
      did: owner.did,
      rkey,
      ...(owner.handle ? { handle: owner.handle } : {}),
      ...value,
      ...people,
    }
  }

  async function loadRingWithHandles(identifier: string, rkey: string, fresh: boolean): Promise<RingView | null> {
    const ring = await loadRing(identifier, rkey, fresh)
    if (!ring) return null
    const handles = await handlesOf([...ring.members, ...ring.pending].map((m) => m.did))
    const withHandle = <T extends { did: string }>(m: T) => {
      const handle = handles.get(m.did)
      return handle ? { ...m, handle } : m
    }
    return { ...ring, members: ring.members.map(withHandle), pending: ring.pending.map(withHandle) }
  }

  function getRing(identifier: string, rkey: string, fresh = false): Promise<RingView | null> {
    return rings.get(`${identifier} ${rkey}`, () => loadRingWithHandles(identifier, rkey, fresh), fresh)
  }

  async function loadSummary(did: string, rkey: string, fresh: boolean): Promise<RingSummary | null> {
    const ring = await loadRing(did, rkey, fresh)
    return ring?.directory === DIRECTORY_URL ? summarize(ring) : null
  }

  function getSummary(did: string, rkey: string, fresh: boolean): Promise<RingSummary | null> {
    return summaries.get(`${did} ${rkey}`, () => loadSummary(did, rkey, fresh), fresh)
  }

  async function ringsOf(id: Identity): Promise<RingSummary[]> {
    const records = await network.listRecords(id, RING)
    const views = await mapLimit(records, (r) => getRing(id.did, rkeyOf(r.uri)).catch(() => null))
    return views.flatMap((view) => (view ? [summarize(view)] : []))
  }

  async function listRings(fresh = false): Promise<RingSummary[]> {
    const links = await network.backlinks(DIRECTORY_URL, DIRECTORY_SOURCE)
    const listed = await mapLimit(links, (link) => getSummary(link.did, link.rkey, fresh).catch(() => null))
    return listed.flatMap((summary) => summary ?? [])
  }

  async function getActor(identifier: string, fresh = false): Promise<ActorView | null> {
    const id = await identity(identifier, fresh)
    if (!id || hidden.account(id.did)) return null
    const [owned, sites] = await Promise.all([ringsOf(id), network.listRecords(id, SITE)])
    const joined = await mapLimit(sites, async (record): Promise<JoinedRing | null> => {
      const site = normalizeSite(record.value)
      if (!site?.ring) return null
      const { uri } = site.ring
      if (hidden.ring(authorOf(uri), rkeyOf(uri))) {
        return { site: { uri: record.uri, url: site.url, title: site.title }, ring: null }
      }
      const target = await network.getRecord(uri).catch(() => undefined)
      const value = target ? normalizeRing(target.value) : null
      return {
        site: { uri: record.uri, url: site.url, title: site.title },
        ring: value ? { uri, did: authorOf(uri), rkey: rkeyOf(uri), name: value.name } : null,
        ...(target === null ? { gone: true as const } : {}),
      }
    })
    return {
      did: id.did,
      ...(id.handle ? { handle: id.handle } : {}),
      rings: owned,
      joined: joined.flatMap((j) => j ?? []),
    }
  }

  async function siteUrl(owner: Identity, rkey: string, siteUri: string, fresh: boolean): Promise<string | null> {
    if (parseGroupSiteUri(siteUri)) {
      const ring = await getRing(owner.did, rkey, fresh)
      return ring?.members.find((member) => member.uri === siteUri)?.url ?? null
    }
    const record = await network.getRecord(siteUri)
    const site = record ? normalizeSite(record.value) : null
    return site?.ring?.uri === ringUri(owner.did, rkey) ? site.url : null
  }

  async function loadLinks(
    identifier: string,
    rkey: string,
    siteUri: string,
    fresh: boolean,
  ): Promise<CheckedLinks | null> {
    const owner = await identity(identifier)
    if (
      !owner ||
      hidden.ring(owner.did, rkey) ||
      hidden.account(parseGroupSiteUri(siteUri)?.repo ?? authorOf(siteUri))
    ) {
      return null
    }
    const url = await siteUrl(owner, rkey, siteUri, fresh)
    if (!url) return null

    return { status: await scanSite({ ...owner, rkey }, url), url }
  }

  async function scanSite(ring: { did: string; handle?: string; rkey: string }, url: string): Promise<LinkStatus> {
    const readPage = (address: string) => network.readPage(address).catch(() => null)
    const hasLinks = (page: Page | null) =>
      page !== null && hasRingLinks(page.html, [ring.did, ...(ring.handle ? [ring.handle] : [])], ring.rkey)

    const home = await readPage(url)
    if (home === null) return 'unreachable'
    if (hasLinks(home)) return 'found'
    const pages = await Promise.all(webringPages(home.html, home.url).map(readPage))
    return pages.some(hasLinks) ? 'found' : 'missing'
  }

  function getLinks(identifier: string, rkey: string, siteUri: string, fresh = false): Promise<CheckedLinks | null> {
    return links.get(`${identifier} ${rkey} ${siteUri}`, () => loadLinks(identifier, rkey, siteUri, fresh), fresh)
  }

  async function getBlob(id: Identity, cid: string) {
    return hidden.account(id.did) ? null : network.getBlob(id, cid)
  }

  return { actor: getActor, blob: getBlob, identity, links: getLinks, listRings, ring: getRing, scan: scanSite }
}
