import type { LinkStatus } from './links'
import type { Direction, Member } from './ring'
import { findMember } from './ring'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const RECHECK_CURRENT_MS = 5 * MINUTE
const RECHECK_FAILING_MS = 3 * HOUR
const RECHECK_LINKED_MS = 12 * HOUR
const RECHECK_UNLINKED_MS = DAY
const DROP_MISSING_MS = 3 * HOUR
const DROP_UNREACHABLE_MS = 3 * DAY

export interface SiteCheck {
  checkedAt: number
  failingSince?: number
  isLinked: boolean
  status: LinkStatus
}

export interface SavedSite {
  check?: SiteCheck
  did: string
  uri: string
  url: string
}

export interface SavedRing {
  savedAt: number
  sites: SavedSite[]
}

export interface CheckResult {
  status: LinkStatus
  uri: string
  url: string
}

export function applyResult(check: SiteCheck | undefined, status: LinkStatus, now: number): SiteCheck {
  if (status === 'found') return { checkedAt: now, isLinked: true, status }
  const failingSince = check?.failingSince ?? now
  const limit = status === 'missing' ? DROP_MISSING_MS : DROP_UNREACHABLE_MS
  return { checkedAt: now, failingSince, isLinked: Boolean(check?.isLinked) && now - failingSince < limit, status }
}

export function saveRing(
  members: readonly Member[],
  saved: SavedRing | null,
  results: readonly CheckResult[],
  now: number,
): SavedRing {
  const previous = new Map(saved?.sites.map((site) => [siteId(site), site.check]))
  const latest = new Map(results.map((result) => [siteId(result), result.status]))
  return {
    savedAt: now,
    sites: members.map(({ did, uri, url }) => {
      const id = siteId({ uri, url })
      const status = latest.get(id)
      const check = status ? applyResult(previous.get(id), status, now) : previous.get(id)
      return { ...(check ? { check } : {}), did, uri, url }
    }),
  }
}

export function hasSameSites(members: readonly Member[], saved: SavedRing): boolean {
  return (
    members.length === saved.sites.length && members.every((member, i) => siteId(member) === siteId(saved.sites[i]!))
  )
}

export function dueSites(
  sites: readonly SavedSite[],
  options: { current?: string; limit: number; now: number; target?: string },
): SavedSite[] {
  const { current, limit, now, target } = options
  const rank = (site: SavedSite) => (site.uri === current ? 0 : site.uri === target ? 1 : 2)
  return sites
    .filter((site) => isDue(site, site.uri === current, now))
    .sort((a, b) => rank(a) - rank(b) || (a.check?.checkedAt ?? 0) - (b.check?.checkedAt ?? 0))
    .slice(0, limit)
}

export function linkedNeighbour<T extends { url: string }>(
  sites: readonly T[],
  from: string | undefined,
  direction: Direction,
  isLinked: (site: T) => boolean,
  random: () => number = Math.random,
): T | null {
  const index = findMember(sites, from)
  if (direction === 'random') {
    const pool = sites.filter((site, i) => i !== index && isLinked(site))
    return pool[Math.floor(random() * pool.length)] ?? null
  }
  const others = [...sites.slice(index + 1), ...sites.slice(0, Math.max(index, 0))]
  return (direction === 'next' ? others.find(isLinked) : others.findLast(isLinked)) ?? null
}

function siteId({ uri, url }: { uri: string; url: string }): string {
  return `${uri} ${url}`
}

function isDue({ check }: SavedSite, isCurrent: boolean, now: number): boolean {
  if (!check) return true
  const age = now - check.checkedAt
  if (check.isLinked) return age >= (check.failingSince === undefined ? RECHECK_LINKED_MS : RECHECK_FAILING_MS)
  return age >= (isCurrent ? RECHECK_CURRENT_MS : RECHECK_UNLINKED_MS)
}
