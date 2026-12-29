import type { Emblem, IconRef } from './icon'
import { normalizeEmblem, normalizeIcon } from './icon'
import type { LinkStatus } from './links'

type JoinPolicy = 'open' | 'approval' | 'invite' | 'group'

export const DIRECTORY_URL = 'https://webring.space'

export interface StrongRef {
  uri: string
  cid: string
}

export interface RingValue {
  name: string
  description?: string
  homepage?: string
  icon?: IconRef
  emblem?: Emblem
  directory?: string
  joinPolicy: JoinPolicy
  createdAt: string
  updatedAt?: string
}

export interface SiteValue {
  ring?: StrongRef
  url: string
  title: string
  description?: string
  createdAt: string
  updatedAt?: string
}

export interface AcceptValue {
  ring: StrongRef
  site: StrongRef
  createdAt: string
}

export interface BlockValue {
  ring: StrongRef
  subject: string
  createdAt: string
}

export interface Stored<T> {
  uri: string
  cid: string
  value: T
}

export interface Member {
  uri: string
  cid: string
  did: string
  handle?: string
  url: string
  title: string
  description?: string
  joinedAt: string
  links?: LinkStatus
}

export interface RingView {
  uri: string
  cid: string
  did: string
  rkey: string
  handle?: string
  name: string
  description?: string
  homepage?: string
  icon?: IconRef
  emblem?: Emblem
  directory?: string
  joinPolicy: JoinPolicy
  groupHost?: string
  createdAt: string
  members: Member[]
  pending: Member[]
  blocked: string[]
}

export interface RingSummary {
  uri: string
  did: string
  rkey: string
  handle?: string
  name: string
  description?: string
  icon?: IconRef
  emblem?: Emblem
  joinPolicy: JoinPolicy
  createdAt: string
  memberCount: number
}

export interface JoinedRing {
  site: { uri: string; url: string; title: string }
  ring: { uri: string; did: string; rkey: string; name: string } | null
  gone?: true
}

export interface ActorView {
  did: string
  handle?: string
  rings: RingSummary[]
  joined: JoinedRing[]
}

export type Direction = 'next' | 'prev' | 'random'

const EPOCH = new Date(0).toISOString()
const JOIN_POLICIES: readonly JoinPolicy[] = ['open', 'approval', 'invite', 'group']

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}

function ref(value: unknown): StrongRef | undefined {
  const r = value as Partial<StrongRef> | null | undefined
  return r && typeof r === 'object' && str(r.uri) && str(r.cid) ? { uri: r.uri!, cid: r.cid! } : undefined
}

export function normalizeRing(raw: unknown): RingValue | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const name = str(r.name)
  if (!name) return null
  const icon = normalizeIcon(r.icon)
  const emblem = normalizeEmblem(r.emblem)
  return {
    name,
    ...(str(r.description) ? { description: str(r.description) } : {}),
    ...(httpUrl(r.homepage) ? { homepage: httpUrl(r.homepage) } : {}),
    ...(icon ? { icon } : {}),
    ...(emblem ? { emblem } : {}),
    ...(r.directory === DIRECTORY_URL ? { directory: DIRECTORY_URL } : {}),
    joinPolicy: JOIN_POLICIES.find((p) => p === r.joinPolicy) ?? 'open',
    createdAt: str(r.createdAt) ?? EPOCH,
    ...(str(r.updatedAt) ? { updatedAt: str(r.updatedAt) } : {}),
  }
}

export function normalizeSite(raw: unknown, options: { private?: boolean } = {}): SiteValue | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const ring = ref(r.ring)
  const url = httpUrl(r.url)
  if ((!ring && !options.private) || !url) return null
  return {
    ...(ring && !options.private ? { ring } : {}),
    url,
    title: str(r.title) ?? new URL(url).host,
    ...(str(r.description) ? { description: str(r.description) } : {}),
    createdAt: str(r.createdAt) ?? EPOCH,
    ...(str(r.updatedAt) ? { updatedAt: str(r.updatedAt) } : {}),
  }
}

export function normalizeAccept(raw: unknown): AcceptValue | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const ring = ref(r.ring)
  const site = ref(r.site)
  return ring && site ? { ring, site, createdAt: str(r.createdAt) ?? EPOCH } : null
}

export function normalizeBlock(raw: unknown): BlockValue | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const ring = ref(r.ring)
  const subject = str(r.subject)
  return ring && subject?.startsWith('did:') ? { ring, subject, createdAt: str(r.createdAt) ?? EPOCH } : null
}

export function httpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}

export function authorOf(uri: string): string {
  return uri.replace(/^at:\/\//, '').split('/')[0] ?? ''
}

export function rkeyOf(uri: string): string {
  return uri.split('/').pop() ?? ''
}

export function ringUri(did: string, rkey: string): string {
  return `at://${did}/space.webring.ring/${rkey}`
}

interface MembershipInput {
  ringUri: string
  ownerDid: string
  joinPolicy: JoinPolicy
  sites: Stored<SiteValue>[]
  accepts: AcceptValue[]
  blocks: BlockValue[]
}

export function membership(input: MembershipInput): Pick<RingView, 'members' | 'pending' | 'blocked'> {
  const blocked = new Set(input.blocks.filter((b) => b.ring.uri === input.ringUri).map((b) => b.subject))
  const accepted = new Set(input.accepts.filter((a) => a.ring.uri === input.ringUri).map((a) => a.site.uri))
  const latest = new Map<string, Stored<SiteValue>>()
  for (const site of input.sites) {
    if (site.value.ring?.uri !== input.ringUri) continue
    const did = authorOf(site.uri)
    const key = `${did} ${siteKey(site.value.url)}`
    const seen = latest.get(key)
    if (!seen || site.value.createdAt < seen.value.createdAt) latest.set(key, site)
  }

  const members: Member[] = []
  const pending: Member[] = []
  for (const site of latest.values()) {
    const did = authorOf(site.uri)
    if (blocked.has(did)) continue
    const member = toMember(site)
    const listed = input.joinPolicy === 'open' || did === input.ownerDid || accepted.has(site.uri)
    ;(listed ? members : pending).push(member)
  }
  return { members: sortMembers(members), pending: sortMembers(pending), blocked: [...blocked].sort() }
}

export function privateMembers(sites: readonly (Stored<SiteValue> & { repo: string })[]): Member[] {
  const latest = new Map<string, Stored<SiteValue> & { repo: string }>()
  for (const site of sites) {
    const key = `${site.repo} ${siteKey(site.value.url)}`
    const seen = latest.get(key)
    if (!seen || site.value.createdAt < seen.value.createdAt) latest.set(key, site)
  }
  return sortMembers([...latest.values()].map((site) => Object.assign(toMember(site), { did: site.repo })))
}

export function spaceUri(authority: string, skey: string): string {
  return `at:space/${authority}/space.webring.private/${skey}`
}

export function privateSiteUri(authority: string, skey: string, repo: string, rkey: string): string {
  return `${spaceUri(authority, skey)}/${repo}/space.webring.site/${rkey}`
}

function toMember(site: Stored<SiteValue>): Member {
  return {
    uri: site.uri,
    cid: site.cid,
    did: authorOf(site.uri),
    url: site.value.url,
    title: site.value.title,
    ...(site.value.description ? { description: site.value.description } : {}),
    joinedAt: site.value.createdAt,
  }
}

function sortMembers(members: Member[]): Member[] {
  return members.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.uri.localeCompare(b.uri))
}

export function siteKey(url: string): string {
  try {
    const u = new URL(url)
    const host = u.host.toLowerCase().replace(/^www\./, '')
    const path = u.pathname.replace(/\/(index\.html?)?$/, '')
    return `${host}${path}`
  } catch {
    return url
  }
}

export function findMember(members: readonly { url: string }[], from: string | undefined): number {
  if (!from) return -1
  const key = siteKey(from)
  const exact = members.findIndex((m) => siteKey(m.url) === key)
  if (exact !== -1) return exact
  let best = -1
  let bestLength = -1
  for (const [i, m] of members.entries()) {
    const k = siteKey(m.url)
    if ((key === k || key.startsWith(`${k}/`)) && k.length > bestLength) {
      best = i
      bestLength = k.length
    }
  }
  return best
}

export function neighbour(
  members: readonly Member[],
  from: string | undefined,
  direction: Direction,
  random: () => number = Math.random,
): Member | null {
  if (!members.length) return null
  const index = findMember(members, from)
  if (direction === 'random') {
    const others = members.filter((_, i) => i !== index)
    const pool = others.length ? others : members
    return pool[Math.floor(random() * pool.length)] ?? null
  }
  if (index === -1) return direction === 'next' ? members[0]! : members.at(-1)!
  const step = direction === 'next' ? 1 : -1
  return members[(index + step + members.length) % members.length]!
}
