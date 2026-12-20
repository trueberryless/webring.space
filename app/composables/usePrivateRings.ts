import type { PrivateMember } from '~/utils/private-rings'
import { requirePrivateBackend } from '~/utils/private-rings'
import type { PrivateRef } from '~~/shared/webring/private'
import { privateRingView } from '~~/shared/webring/private'
import type { RingView } from '~~/shared/webring/ring'
import { rkeyOf } from '~~/shared/webring/ring'
import { nextTid } from '~~/shared/webring/tid'
import type { RingInput, SiteInput } from './useWebrings'

function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== '')) as T
}

function ringRecord(input: RingInput, createdAt: string, updatedAt?: string) {
  return compact({
    name: input.name,
    description: input.description,
    homepage: input.homepage,
    emblem: input.icon?.kind === 'emblem' ? input.icon.emblem : undefined,
    joinPolicy: 'invite',
    createdAt,
    updatedAt,
  })
}

export function resolveActor(actor: string) {
  return $fetch<{ did: string; handle?: string }>(`/api/identity/${encodeURIComponent(actor.trim().replace(/^@/, ''))}`)
}

export function usePrivateRings() {
  const config = useRuntimeConfig()
  const appviewDid = String(config.public.appviewDid ?? '')

  async function createPrivateRing(input: RingInput): Promise<PrivateRef> {
    const user = useAuthUser().value
    if (!user) throw new Error('Sign in to create a private ring.')
    const ref = { authority: user.did, skey: nextTid() }
    await requirePrivateBackend().create(
      ref,
      ringRecord(input, new Date().toISOString()),
      appviewDid ? [appviewDid] : [],
    )
    return ref
  }

  async function loadPrivateRing(ref: PrivateRef): Promise<RingView | null> {
    return privateRingView(ref, await requirePrivateBackend().read(ref))
  }

  async function listPrivateRings(): Promise<RingView[]> {
    const backend = requirePrivateBackend()
    const refs = await backend.discover()
    const views = await Promise.all(refs.map((ref) => loadPrivateRing(ref).catch(() => null)))
    return views.flatMap((view) => view ?? [])
  }

  async function updatePrivateRing(ring: RingView, input: RingInput) {
    await requirePrivateBackend().putRing(
      { authority: ring.did, skey: ring.rkey },
      ringRecord(input, ring.createdAt, new Date().toISOString()),
    )
  }

  async function deletePrivateRing(ring: RingView) {
    await requirePrivateBackend().destroy({ authority: ring.did, skey: ring.rkey })
  }

  async function listMembers(ring: RingView): Promise<PrivateMember[]> {
    const members = await requirePrivateBackend().members({ authority: ring.did, skey: ring.rkey })
    return members.filter((m) => m.did !== appviewDid && m.did !== ring.did)
  }

  async function inviteMember(ring: RingView, actor: string): Promise<{ did: string; handle?: string }> {
    const identity = await resolveActor(actor)
    await requirePrivateBackend().invite({ authority: ring.did, skey: ring.rkey }, identity.did)
    return identity
  }

  async function removeMember(ring: RingView, did: string) {
    await requirePrivateBackend().remove({ authority: ring.did, skey: ring.rkey }, did)
  }

  async function addSite(ring: RingView, input: SiteInput) {
    const rkey = nextTid()
    const createdAt = new Date().toISOString()
    await requirePrivateBackend().putSite(
      { authority: ring.did, skey: ring.rkey },
      rkey,
      compact({ ...input, createdAt }),
    )
    return { rkey, createdAt }
  }

  async function updateSite(ring: RingView, siteUri: string, input: SiteInput, joinedAt: string) {
    await requirePrivateBackend().putSite(
      { authority: ring.did, skey: ring.rkey },
      rkeyOf(siteUri),
      compact({ ...input, createdAt: joinedAt, updatedAt: new Date().toISOString() }),
    )
  }

  async function removeSite(ring: RingView, siteUri: string) {
    await requirePrivateBackend().deleteSite({ authority: ring.did, skey: ring.rkey }, rkeyOf(siteUri))
  }

  async function leavePrivateRing(ring: RingView) {
    await requirePrivateBackend().leave({ authority: ring.did, skey: ring.rkey })
  }

  return {
    addSite,
    appviewConfigured: Boolean(appviewDid),
    createPrivateRing,
    deletePrivateRing,
    inviteMember,
    leavePrivateRing,
    listMembers,
    listPrivateRings,
    loadPrivateRing,
    removeMember,
    removeSite,
    updatePrivateRing,
    updateSite,
  }
}
