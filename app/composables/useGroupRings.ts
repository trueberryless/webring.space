import type { RingInput, SiteInput } from './useWebrings'
import { compact } from './useWebrings'
import { _setGroupAccount, requireGroupAccount, requireGroupBackend } from '~/utils/group-rings'
import type { PrivateRef } from '~~/shared/webring/private'
import { groupSiteUri } from '~~/shared/webring/group'
import type { RingView } from '~~/shared/webring/ring'
import { rkeyOf } from '~~/shared/webring/ring'
import { nextTid } from '~~/shared/webring/tid'

export function useConnectedGroups() {
  return useState<string[]>('webring-connected-groups', () => [])
}

export function useGroupRings() {
  const connected = useConnectedGroups()
  const user = useAuthUser()

  async function activate(open: (oauth: GroupOAuth) => Promise<GroupSession>, signal?: AbortSignal): Promise<string> {
    const oauth = await loadOAuth()
    const me = user.value?.did
    if (!oauth || !me) throw new Error('Sign in to manage a group ring.')
    let session: GroupSession
    try {
      session = await open(oauth)
    } finally {
      await oauth.client.restore(me, false).catch(() => undefined)
    }
    const [{ createAirspace }, { collections, spaces }, { createGroupSpaces }] = await Promise.all([
      import('airspace'),
      import('~~/shared/atproto/collections'),
      import('~/utils/group-backend'),
    ])
    const groupSpaces = await createGroupSpaces(session as never)
    signal?.throwIfAborted()
    _setGroupAccount(session.did, {
      ...groupSpaces,
      airspace: createAirspace({ collections, identity: session.did, session, spaces }),
    })
    connected.value = [...new Set([...connected.value, session.did])]
    return session.did
  }

  function isOwnAccount(identifier: string): boolean {
    return identifier === user.value?.did || identifier.toLowerCase() === user.value?.handle?.toLowerCase()
  }

  async function connectGroup(identifier: string, signal?: AbortSignal): Promise<string> {
    if (isOwnAccount(identifier)) throw Object.assign(new Error('This is not a group.'), { error: 'UnsupportedPolicy' })
    const { groupAccountScopes } = await import('~~/shared/atproto/collections')
    let opened: GroupSession | undefined
    try {
      const did = await activate(async (oauth) => {
        opened = await oauth.client.signInPopup(identifier, { scope: groupAccountScopes.join(' '), signal })
        return opened
      }, signal)
      rememberGroup(did)
      return did
    } catch (error) {
      if (opened && !rememberedGroups().includes(opened.did)) void opened.signOut().catch(() => undefined)
      throw error
    }
  }

  async function restoreGroup(did: string): Promise<void> {
    if (connected.value.includes(did) || !rememberedGroups().includes(did)) return
    try {
      await activate((oauth) => oauth.client.restore(did))
    } catch (error) {
      console.warn('[webring] could not restore the group session', error)
    }
  }

  async function createGroupRing(did: string, input: RingInput): Promise<PrivateRef> {
    const { airspace, createSpace, deleteSpace } = requireGroupAccount(did)
    const rkey = nextTid()
    await createSpace(rkey)
    try {
      await useWebrings(() => airspace).createRing({ ...input, joinPolicy: 'group' }, rkey)
    } catch (error) {
      await deleteSpace(rkey).catch(() => undefined)
      throw error
    }
    return { authority: did, skey: rkey }
  }

  async function deleteGroupRing(ring: RingView): Promise<void> {
    const { airspace, deleteSpace } = requireGroupAccount(ring.did)
    await useWebrings(() => airspace).deleteRing(ring)
    await deleteSpace(ring.rkey)
  }

  async function joinGroupRing(ring: RingView, input: SiteInput): Promise<GroupSite | null> {
    const backend = requireGroupBackend()
    const me = user.value?.did
    if (!me || !ring.groupHost) throw new Error('The server of this group did not answer.')
    if ((await backend.join(ring.did, ring.groupHost)) === 'pending') return null
    const createdAt = new Date().toISOString()
    const ref = refOf(ring)
    const rkey = nextTid()
    await backend.putSite(ref, rkey, compact({ ...input, createdAt }))
    return { cid: '', createdAt, uri: groupSiteUri(ref, me, rkey) }
  }

  async function updateGroupSite(ring: RingView, siteUri: string, input: SiteInput, joinedAt: string): Promise<void> {
    const site = compact({ ...input, createdAt: joinedAt, updatedAt: new Date().toISOString() })
    await requireGroupBackend().putSite(refOf(ring), rkeyOf(siteUri), site)
  }

  async function leaveGroupRing(ring: RingView, siteUri: string): Promise<void> {
    await requireGroupBackend().deleteSite(refOf(ring), rkeyOf(siteUri))
  }

  async function listGroupRings(): Promise<RingView[]> {
    const refs = await requireGroupBackend().discover()
    const rings = await Promise.all(refs.map((ref) => fetchRing(ref.authority, ref.skey, true).catch(() => null)))
    return rings.flatMap((ring) => (ring?.members.some((member) => member.did === user.value?.did) ? [ring] : []))
  }

  return {
    connectGroup,
    createGroupRing,
    deleteGroupRing,
    joinGroupRing,
    leaveGroupRing,
    listGroupRings,
    restoreGroup,
    updateGroupSite,
  }
}

function refOf(ring: RingView): PrivateRef {
  return { authority: ring.did, skey: ring.rkey }
}

interface GroupSite {
  cid: string
  createdAt: string
  uri: string
}

type GroupOAuth = NonNullable<Awaited<ReturnType<typeof loadOAuth>>>
type GroupSession = Awaited<ReturnType<GroupOAuth['restore']>>
