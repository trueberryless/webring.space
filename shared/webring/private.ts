import type { RingView } from './ring'
import { normalizeRing, normalizeSite, privateMembers, privateSiteUri, spaceUri } from './ring'

export interface PrivateRef {
  authority: string
  skey: string
}

export interface PrivateRecord {
  repo: string
  rkey: string
  value: unknown
}

export interface PrivateRingData {
  ring: unknown
  sites: PrivateRecord[]
}

const SPACE_URI_RE = /^at:space\/([^/]+)\/space\.webring\.private\/([^/]+)$/

export function parsePrivateUri(uri: string): PrivateRef | null {
  const match = SPACE_URI_RE.exec(uri)
  return match ? { authority: match[1]!, skey: match[2]! } : null
}

export function privateRingView(ref: PrivateRef, data: PrivateRingData): RingView | null {
  const ring = normalizeRing(data.ring)
  if (!ring) return null
  delete ring.icon
  const sites = data.sites.flatMap((record) => {
    const value = normalizeSite(record.value, { private: true })
    if (!value) return []
    return [
      { repo: record.repo, uri: privateSiteUri(ref.authority, ref.skey, record.repo, record.rkey), cid: '', value },
    ]
  })
  return {
    ...ring,
    joinPolicy: 'invite',
    uri: spaceUri(ref.authority, ref.skey),
    cid: '',
    did: ref.authority,
    rkey: ref.skey,
    members: privateMembers(sites),
    pending: [],
    blocked: [],
  }
}

export function privatePath(ref: PrivateRef): string {
  return `/private/${ref.authority}/${ref.skey}`
}
