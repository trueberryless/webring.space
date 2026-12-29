import type { IconChoice, ResolvedIcon } from '~/utils/ring-icon'
import { iconFields, resolveIcon } from '~/utils/ring-icon'
import type { WebringAirspace } from './useAirspace'
import type { LinkStatus } from '~~/shared/webring/links'
import type { ActorView, JoinedRing, RingSummary, RingView, StrongRef } from '~~/shared/webring/ring'
import { DIRECTORY_URL, normalizeAccept, normalizeBlock, rkeyOf } from '~~/shared/webring/ring'

export type RingVisibility = 'listed' | 'unlisted' | 'private'

export interface RingInput {
  name: string
  description?: string
  homepage?: string
  icon?: IconChoice | null
  joinPolicy: 'open' | 'approval' | 'group'
  group?: string
  visibility: RingVisibility
}

export interface SiteInput {
  url: string
  title: string
  description?: string
}

const STRONG_REF = 'com.atproto.repo.strongRef'

function strongRef(target: { uri: string; cid: string }) {
  return { $type: STRONG_REF, uri: target.uri, cid: target.cid } as const
}

export function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== '')) as T
}

function now(): string {
  return new Date().toISOString()
}

function ringRecord({ group: _group, visibility, icon: _icon, ...input }: RingInput, icon: ResolvedIcon) {
  return { ...input, ...iconFields(icon), directory: visibility === 'listed' ? DIRECTORY_URL : undefined }
}

function uploadIcon(airspace: WebringAirspace, input: RingInput): Promise<ResolvedIcon> {
  return resolveIcon(input.icon, (bytes, options) => airspace.blobs.upload(bytes, options))
}

export function ringPath(ring: { did: string; handle?: string; rkey: string }): string {
  return `/ring/${ring.handle ?? ring.did}/${ring.rkey}`
}

export async function fetchRings() {
  const { rings } = await $fetch<{ rings: RingSummary[] }>('/api/rings')
  return { rings: withoutDeletedRings(rings) }
}

export function fetchRing(actor: string, rkey: string, fresh = false) {
  return $fetch<RingView>(`/api/rings/${encodeURIComponent(actor)}/${encodeURIComponent(rkey)}`, {
    query: fresh ? { fresh: Date.now() } : {},
  })
}

export async function fetchLinkStatus(ring: { did: string; rkey: string }, siteUri: string, fresh = false) {
  const { status } = await $fetch<{ status: LinkStatus }>(
    `/api/rings/${encodeURIComponent(ring.did)}/${encodeURIComponent(ring.rkey)}/links`,
    { query: { site: siteUri, ...(fresh ? { fresh: Date.now() } : {}) } },
  )
  return status
}

export function fetchActor(actor: string, fresh = false) {
  return $fetch<ActorView>(`/api/actors/${encodeURIComponent(actor)}`, {
    query: fresh ? { fresh: Date.now() } : {},
  })
}

async function ownRefs<T extends { ring: StrongRef }>(
  list: () => Promise<{ rkey: string; value: unknown }[]>,
  normalize: (raw: unknown) => T | null,
  ringUri: string,
) {
  const records = await list()
  return records.flatMap((r) => {
    const value = normalize(r.value)
    return value && value.ring.uri === ringUri ? [{ rkey: r.rkey, value }] : []
  })
}

export function useWebrings(getAirspace: () => WebringAirspace = requireAirspace) {
  async function createRing(input: RingInput, rkey?: string) {
    const airspace = getAirspace()
    const icon = await uploadIcon(airspace, input)
    const record = compact({ ...ringRecord(input, icon), createdAt: now() })
    const created = await (rkey ? airspace.ring.put(rkey, record) : airspace.ring.create(record))
    return { uri: created.uri, cid: created.cid, rkey: created.rkey, ...icon }
  }

  async function updateRing(ring: RingView, input: RingInput): Promise<ResolvedIcon> {
    const airspace = getAirspace()
    const icon = await uploadIcon(airspace, input)
    await airspace.ring.put(
      ring.rkey,
      compact({ ...ringRecord(input, icon), createdAt: ring.createdAt, updatedAt: now() }),
    )
    return icon
  }

  async function deleteRing(ring: RingView) {
    const airspace = getAirspace()
    const [accepts, blocks] = await Promise.all([
      ownRefs(() => airspace.accept.list(), normalizeAccept, ring.uri),
      ownRefs(() => airspace.block.list(), normalizeBlock, ring.uri),
    ])
    await airspace.batch((b) => {
      for (const a of accepts) b.accept.delete(a.rkey)
      for (const x of blocks) b.block.delete(x.rkey)
      b.ring.delete(ring.rkey)
    })
    rememberDeletedRings([ring.uri])
  }

  async function joinRing(ring: RingView, input: SiteInput) {
    const airspace = getAirspace()
    const createdAt = now()
    const site = await airspace.site.create(compact({ ring: strongRef(ring), ...input, createdAt }))
    if (ring.joinPolicy === 'approval' && ring.did === useAuthUser().value?.did) {
      await airspace.accept.create({ ring: strongRef(ring), site: strongRef(site), createdAt })
    }
    return { uri: site.uri, cid: site.cid, createdAt }
  }

  async function updateSite(siteUri: string, ring: RingView, input: SiteInput, joinedAt: string) {
    const airspace = getAirspace()
    await airspace.site.put(
      rkeyOf(siteUri),
      compact({ ring: strongRef(ring), ...input, createdAt: joinedAt, updatedAt: now() }),
    )
  }

  async function leaveRing(siteUri: string) {
    await getAirspace().site.delete(rkeyOf(siteUri))
  }

  async function cleanUpSites(joined: readonly JoinedRing[]): Promise<string[]> {
    const removed: string[] = []
    for (const entry of joined) {
      if (!entry.gone) continue
      await retryOnRateLimit(() => leaveRing(entry.site.uri))
      removed.push(entry.site.uri)
    }
    return removed
  }

  async function acceptSite(ring: RingView, site: { uri: string; cid: string }) {
    await getAirspace().accept.create({ ring: strongRef(ring), site: strongRef(site), createdAt: now() })
  }

  async function removeMember(ring: RingView, did: string) {
    const airspace = getAirspace()
    const accepts = await ownRefs(() => airspace.accept.list(), normalizeAccept, ring.uri)
    await airspace.batch((b) => {
      for (const a of accepts) if (a.value.site.uri.startsWith(`at://${did}/`)) b.accept.delete(a.rkey)
      b.block.create({ ring: strongRef(ring), subject: did, createdAt: now() })
    })
  }

  async function unblock(ring: RingView, did: string) {
    const airspace = getAirspace()
    const blocks = await ownRefs(() => airspace.block.list(), normalizeBlock, ring.uri)
    await airspace.batch((b) => {
      for (const x of blocks) if (x.value.subject === did) b.block.delete(x.rkey)
    })
  }

  return {
    acceptSite,
    cleanUpSites,
    createRing,
    deleteRing,
    joinRing,
    leaveRing,
    removeMember,
    unblock,
    updateRing,
    updateSite,
  }
}
