import { mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { _setPrivateBackend, privateBackend, requirePrivateBackend } from '~/utils/private-rings'
import { createFakePrivateBackend } from '../support/private-backend'
import { signIn } from '../support/session'
import '../support/reset'

const config = vi.hoisted(() => ({ appviewDid: 'did:plc:appview' }))

mockNuxtImport('useRuntimeConfig', () => () => ({ public: { appviewDid: config.appviewDid } }))

afterEach(() => _setPrivateBackend(null))

function setup() {
  signIn('did:plc:me')
  const backend = createFakePrivateBackend()
  _setPrivateBackend(backend)
  return { backend, rings: usePrivateRings() }
}

const INPUT = { name: 'Secret', description: '', joinPolicy: 'open' as const, visibility: 'private' as const }

describe('usePrivateRings', () => {
  it('needs the private spaces permission', () => {
    expect(privateBackend()).toBeNull()
    expect(() => requirePrivateBackend()).toThrow('permission')
  })

  it('creates a ring that the appview can read and lists it', async () => {
    const { backend, rings } = setup()
    const ref = await rings.createPrivateRing(INPUT)
    expect(ref.authority).toBe('did:plc:me')
    expect(backend.create).toHaveBeenCalledWith(
      ref,
      expect.objectContaining({ name: 'Secret', joinPolicy: 'invite' }),
      ['did:plc:appview'],
    )
    expect(backend.create.mock.calls[0]![1]).not.toHaveProperty('description')
    const list = await rings.listPrivateRings()
    expect(list.map((r) => r.name)).toEqual(['Secret'])
    expect(rings.appviewConfigured).toBe(true)
  })

  it('adds, edits and removes the own site', async () => {
    const { rings } = setup()
    const ref = await rings.createPrivateRing(INPUT)
    let ring = (await rings.loadPrivateRing(ref))!
    const site = await rings.addSite(ring, { url: 'https://me.test/', title: 'Me' })
    ring = (await rings.loadPrivateRing(ref))!
    expect(ring.members.map((m) => m.title)).toEqual(['Me'])
    await rings.updateSite(ring, ring.members[0]!.uri, { url: 'https://me.test/', title: 'New' }, site.createdAt)
    ring = (await rings.loadPrivateRing(ref))!
    expect(ring.members[0]).toMatchObject({ title: 'New', joinedAt: site.createdAt })
    await rings.removeSite(ring, ring.members[0]!.uri)
    expect((await rings.loadPrivateRing(ref))!.members).toEqual([])
  })

  it('invites people by handle and hides the owner and the appview from the member list', async () => {
    registerEndpoint('/api/identity/friend.test', () => ({ did: 'did:plc:friend', handle: 'friend.test' }))
    const { rings } = setup()
    const ring = (await rings.loadPrivateRing(await rings.createPrivateRing(INPUT)))!
    expect(await rings.inviteMember(ring, ' @friend.test ')).toEqual({ did: 'did:plc:friend', handle: 'friend.test' })
    expect(await rings.listMembers(ring)).toEqual([{ did: 'did:plc:friend', read: true, write: true }])
    await rings.removeMember(ring, 'did:plc:friend')
    expect(await rings.listMembers(ring)).toEqual([])
  })

  it('renames, leaves and deletes rings', async () => {
    const { backend, rings } = setup()
    const ref = await rings.createPrivateRing(INPUT)
    const ring = (await rings.loadPrivateRing(ref))!
    await rings.updatePrivateRing(ring, { ...INPUT, name: 'Renamed' })
    expect((await rings.loadPrivateRing(ref))!.name).toBe('Renamed')
    await rings.leavePrivateRing(ring)
    expect(backend.leave).toHaveBeenCalled()
    await rings.deletePrivateRing(ring)
    expect(await rings.listPrivateRings()).toEqual([])
  })

  it('keeps emblems but never pictures in private rings', async () => {
    const { backend, rings } = setup()
    const emblem = { name: 'pixel:music', color: 'pink' as const }
    const ref = await rings.createPrivateRing({ ...INPUT, icon: { kind: 'emblem', emblem } })
    expect((await rings.loadPrivateRing(ref))!.emblem).toEqual(emblem)
    const ring = (await rings.loadPrivateRing(ref))!
    const icon = { cid: 'bafkreibme22gw2h7y2h7tg2fhqotaqjucnbc24deqo72b6mkl2egezxhvy', mimeType: 'image/png' as const }
    await rings.updatePrivateRing(ring, { ...INPUT, icon: { kind: 'stored', icon } })
    expect(backend.putRing.mock.calls.at(-1)![1]).not.toHaveProperty('icon')
    expect(backend.putRing.mock.calls.at(-1)![1]).not.toHaveProperty('emblem')
  })

  it('needs a signed in user to create a ring', async () => {
    _setPrivateBackend(createFakePrivateBackend())
    await expect(usePrivateRings().createPrivateRing(INPUT)).rejects.toThrow('Sign in')
  })

  it('skips the reader when the appview has no account', async () => {
    config.appviewDid = ''
    const { backend, rings } = setup()
    await rings.createPrivateRing(INPUT)
    expect(backend.create.mock.calls[0]![2]).toEqual([])
    expect(rings.appviewConfigured).toBe(false)
    config.appviewDid = 'did:plc:appview'
  })
})
