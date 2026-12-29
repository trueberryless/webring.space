import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import type { RingView } from '~~/shared/webring/ring'
import { _setGroupBackend } from '~/utils/group-rings'
import { _setPrivateBackend } from '~/utils/private-rings'
import { FAKE_CID } from '../support/airspace'
import { png } from '../support/images'
import { createFakePrivateBackend } from '../support/private-backend'
import { signIn } from '../support/session'
import '../support/reset'

function ring(overrides: Partial<RingView> = {}): RingView {
  return {
    uri: 'at://did:plc:owner/space.webring.ring/r1',
    cid: 'cid-r1',
    did: 'did:plc:owner',
    rkey: 'r1',
    name: 'Cozy',
    joinPolicy: 'open',
    createdAt: '2026-01-01T00:00:00.000Z',
    members: [],
    pending: [],
    blocked: [],
    ...overrides,
  }
}

const REF = { $type: 'com.atproto.repo.strongRef', uri: 'at://did:plc:owner/space.webring.ring/r1', cid: 'cid-r1' }

describe('useWebrings', () => {
  it('creates and updates a ring without empty fields', async () => {
    const airspace = signIn('did:plc:owner')
    const { createRing, updateRing } = useWebrings()
    const created = await createRing({ name: 'Cozy', description: '', joinPolicy: 'approval', visibility: 'listed' })
    const stored = airspace.ring.rows.get(created.rkey) as Record<string, unknown>
    expect(stored).toMatchObject({ name: 'Cozy', joinPolicy: 'approval', directory: 'https://webring.space' })
    expect(stored).not.toHaveProperty('description')
    await updateRing(ring({ rkey: created.rkey }), { name: 'Cozier', joinPolicy: 'open', visibility: 'unlisted' })
    expect(airspace.ring.rows.get(created.rkey)).toMatchObject({ name: 'Cozier', createdAt: ring().createdAt })
    expect(airspace.ring.rows.get(created.rkey)).not.toHaveProperty('directory')
  })

  it('saves an emblem and uploads a cleaned picture', async () => {
    const airspace = signIn('did:plc:owner')
    const { createRing, updateRing } = useWebrings()
    const emblem = { name: 'sprite:cat', color: 'violet' as const }
    const created = await createRing({
      name: 'Cats',
      joinPolicy: 'open',
      visibility: 'listed',
      icon: { kind: 'emblem', emblem },
    })
    expect(created.emblem).toEqual(emblem)
    expect(airspace.ring.rows.get(created.rkey)).toMatchObject({ emblem })
    expect(airspace.blobs.upload).not.toHaveBeenCalled()

    const blob = new Blob([png('eXIf')], { type: 'image/png' })
    const resolved = await updateRing(ring({ rkey: created.rkey }), {
      name: 'Cats',
      joinPolicy: 'open',
      visibility: 'listed',
      icon: { kind: 'upload', blob, preview: 'blob:cat' },
    })
    const stored = airspace.ring.rows.get(created.rkey) as Record<string, unknown>
    expect(stored.icon).toEqual({ $type: 'blob', ref: { $link: FAKE_CID }, mimeType: 'image/png', size: png().length })
    expect(stored).not.toHaveProperty('emblem')
    expect(resolved).toEqual({ icon: { cid: FAKE_CID, mimeType: 'image/png', size: png().length } })

    await updateRing(ring({ rkey: created.rkey }), {
      name: 'Cats',
      joinPolicy: 'open',
      visibility: 'listed',
      icon: { kind: 'stored', icon: resolved.icon! },
    })
    expect(airspace.blobs.upload).toHaveBeenCalledTimes(1)
    expect((airspace.ring.rows.get(created.rkey) as Record<string, unknown>).icon).toEqual(stored.icon)

    await updateRing(ring({ rkey: created.rkey }), {
      name: 'Cats',
      joinPolicy: 'open',
      visibility: 'listed',
      icon: null,
    })
    expect(airspace.ring.rows.get(created.rkey)).not.toHaveProperty('icon')
  })

  it('joins a ring with a strong reference and accepts the owner right away', async () => {
    const airspace = signIn('did:plc:owner')
    const { joinRing } = useWebrings()
    const site = await joinRing(ring({ joinPolicy: 'approval' }), { url: 'https://me.test/', title: 'Me' })
    const rkey = site.uri.split('/').pop()!
    expect(airspace.site.rows.get(rkey)).toMatchObject({ ring: REF, url: 'https://me.test/', title: 'Me' })
    expect([...airspace.accept.rows.values()]).toEqual([
      expect.objectContaining({ site: expect.objectContaining({ uri: site.uri }) }),
    ])
  })

  it('does not accept other people joining an approval ring', async () => {
    const airspace = signIn('did:plc:visitor')
    await useWebrings().joinRing(ring({ joinPolicy: 'approval' }), { url: 'https://v.test/', title: 'V' })
    expect(airspace.accept.rows.size).toBe(0)
  })

  it('edits and leaves a site', async () => {
    const airspace = signIn('did:plc:me')
    const { joinRing, updateSite, leaveRing } = useWebrings()
    const site = await joinRing(ring(), { url: 'https://me.test/', title: 'Me' })
    await updateSite(site.uri, ring(), { url: 'https://me.test/', title: 'New name' }, site.createdAt)
    const rkey = site.uri.split('/').pop()!
    expect(airspace.site.rows.get(rkey)).toMatchObject({ title: 'New name', createdAt: site.createdAt })
    await leaveRing(site.uri)
    expect(airspace.site.rows.size).toBe(0)
  })

  it('removes a member by blocking them and dropping their acceptance', async () => {
    const airspace = signIn('did:plc:owner')
    const { acceptSite, removeMember, unblock } = useWebrings()
    await acceptSite(ring(), { uri: 'at://did:plc:bob/space.webring.site/s1', cid: 'c' })
    await acceptSite(ring(), { uri: 'at://did:plc:amy/space.webring.site/s2', cid: 'c' })
    await removeMember(ring(), 'did:plc:bob')
    expect([...airspace.accept.rows.values()]).toHaveLength(1)
    expect([...airspace.block.rows.values()]).toEqual([expect.objectContaining({ subject: 'did:plc:bob', ring: REF })])
    await unblock(ring(), 'did:plc:bob')
    expect(airspace.block.rows.size).toBe(0)
  })

  it('deletes a ring with its acceptances and blocks but keeps those of other rings', async () => {
    const airspace = signIn('did:plc:owner')
    const { acceptSite, removeMember, deleteRing } = useWebrings()
    const other = ring({ uri: 'at://did:plc:owner/space.webring.ring/r2', rkey: 'r2' })
    airspace.ring.rows.set('r1', {})
    await acceptSite(ring(), { uri: 'at://did:plc:a/space.webring.site/s', cid: 'c' })
    await acceptSite(other, { uri: 'at://did:plc:a/space.webring.site/s', cid: 'c' })
    await removeMember(ring(), 'did:plc:b')
    await deleteRing(ring())
    expect(airspace.ring.rows.has('r1')).toBe(false)
    expect(airspace.accept.rows.size).toBe(1)
    expect(airspace.block.rows.size).toBe(0)
  })

  it('hides a deleted ring from a list that still has it', async () => {
    const airspace = signIn('did:plc:owner')
    airspace.ring.rows.set('r1', {})
    const other = ring({ uri: 'at://did:plc:owner/space.webring.ring/r2', rkey: 'r2' })
    const unregister = registerEndpoint('/api/rings', () => ({ rings: [ring(), other] }))
    expect((await fetchRings()).rings).toHaveLength(2)
    await useWebrings().deleteRing(ring())
    expect((await fetchRings()).rings).toEqual([other])
    unregister()
  })

  it('builds ring paths and API requests', async () => {
    expect(ringPath({ did: 'did:plc:a', rkey: 'r' })).toBe('/ring/did:plc:a/r')
    expect(ringPath({ did: 'did:plc:a', handle: 'a.test', rkey: 'r' })).toBe('/ring/a.test/r')
    const answer = (body: unknown) => () => body
    registerEndpoint('/api/rings', answer({ rings: [] }))
    registerEndpoint('/api/rings/a.test/r', answer({ name: 'R' }))
    registerEndpoint('/api/actors/a.test', answer({ did: 'did:plc:a' }))
    expect(await fetchRings()).toEqual({ rings: [] })
    expect(await fetchRing('a.test', 'r', true)).toEqual({ name: 'R' })
    expect(await fetchActor('a.test', true)).toEqual({ did: 'did:plc:a' })
  })
})

describe('useDeleteAllData', () => {
  it('deletes every record and the private space, then signs out', async () => {
    const airspace = signIn('did:plc:owner')
    airspace.ring.rows.set('r1', {})
    airspace.site.rows.set('s1', {})
    airspace.block.rows.set('b1', {})
    localStorage.setItem('webring-accent', '#fff')
    vi.stubGlobal('location', { href: '' })
    const { deleteAll, done, total } = useDeleteAllData()
    await deleteAll()
    expect(airspace.ring.rows.size + airspace.site.rows.size + airspace.block.rows.size).toBe(0)
    expect(airspace.vault.manage.delete).toHaveBeenCalled()
    expect(done.value).toBe(total.value)
    expect(localStorage.getItem('webring-accent')).toBeNull()
    expect(sessionStorage.getItem(DATA_DELETED_KEY)).toBe('1')
    expect(withoutDeletedRings([ring()])).toEqual([])
  })

  it('deletes own private rings and leaves the others', async () => {
    signIn('did:plc:owner')
    const backend = createFakePrivateBackend('did:plc:owner')
    _setPrivateBackend(backend)
    await backend.create({ authority: 'did:plc:owner', skey: 'mine' }, {}, [])
    await backend.create({ authority: 'did:plc:other', skey: 'theirs' }, {}, [])
    vi.stubGlobal('location', { href: '' })
    await useDeleteAllData().deleteAll()
    expect(backend.destroy).toHaveBeenCalledWith({ authority: 'did:plc:owner', skey: 'mine' })
    expect(backend.leave).toHaveBeenCalledWith({ authority: 'did:plc:other', skey: 'theirs' })
    _setPrivateBackend(null)
  })

  it('keeps the session and the records when the private rings cannot be found', async () => {
    const airspace = signIn('did:plc:owner')
    airspace.ring.rows.set('r1', {})
    const backend = createFakePrivateBackend('did:plc:owner')
    backend.discover.mockRejectedValueOnce(new Error('offline'))
    _setPrivateBackend(backend)
    await expect(useDeleteAllData().deleteAll()).rejects.toThrow('offline')
    expect(airspace.ring.rows.size).toBe(1)
    expect(sessionStorage.getItem(DATA_DELETED_KEY)).toBeNull()
    expect(useAuthUser().value?.did).toBe('did:plc:owner')
  })

  it('keeps the session and the records when the group rings cannot be found', async () => {
    const airspace = signIn('did:plc:owner')
    airspace.ring.rows.set('r1', {})
    _setGroupBackend({ discover: async () => Promise.reject(new Error('offline')) } as never)
    await expect(useDeleteAllData().deleteAll()).rejects.toThrow('offline')
    expect(airspace.ring.rows.size).toBe(1)
    expect(sessionStorage.getItem(DATA_DELETED_KEY)).toBeNull()
    expect(useAuthUser().value?.did).toBe('did:plc:owner')
  })

  it('skips the private space when the PDS has none', async () => {
    const airspace = signIn('did:plc:owner')
    airspace.vault.supported.mockResolvedValueOnce(false)
    vi.stubGlobal('location', { href: '' })
    await useDeleteAllData().deleteAll()
    expect(airspace.vault.manage.delete).not.toHaveBeenCalled()
  })
})

describe('cleanUpSites', () => {
  it('removes only the sites whose ring is gone', async () => {
    const airspace = signIn('did:plc:me')
    airspace.site.rows.set('gone', {})
    airspace.site.rows.set('kept', {})
    const removed = await useWebrings().cleanUpSites([
      {
        site: { uri: 'at://did:plc:me/space.webring.site/gone', url: 'https://me.test', title: 'Me' },
        ring: null,
        gone: true,
      },
      { site: { uri: 'at://did:plc:me/space.webring.site/kept', url: 'https://me.test', title: 'Me' }, ring: null },
    ])
    expect(removed).toEqual(['at://did:plc:me/space.webring.site/gone'])
    expect([...airspace.site.rows.keys()]).toEqual(['kept'])
  })
})
