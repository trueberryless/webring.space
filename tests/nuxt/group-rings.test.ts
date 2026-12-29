import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import GroupRingList from '~/components/GroupRingList.vue'
import RingForm from '~/components/RingForm.vue'
import { _setOAuth } from '~/composables/useAirspace'
import { _setGroupAccount, _setGroupBackend } from '~/utils/group-rings'
import RingPage from '~/pages/ring/[actor]/[rkey].vue'
import type { RingView } from '~~/shared/webring/ring'
import { createFakeAirspace } from '../support/airspace'
import { createSession, oauth } from '../support/oauth'
import { signIn } from '../support/session'

const airspaces = vi.hoisted(() => ({ group: null as unknown }))
const spaces = vi.hoisted(() => ({ createSpace: vi.fn(async () => {}), deleteSpace: vi.fn(async () => {}) }))

vi.mock('airspace', async (importOriginal) => ({
  ...(await importOriginal<typeof import('airspace')>()),
  createAirspace: () => airspaces.group,
}))
vi.mock('~/utils/group-backend', () => ({ createGroupBackend: vi.fn(), createGroupSpaces: async () => spaces }))

const GROUP = 'did:plc:group'
const SITE = { title: 'Me', url: 'https://me.test/' }
const INPUT = { joinPolicy: 'group' as const, name: 'Club', visibility: 'listed' as const }

function ring(overrides: Partial<RingView> = {}): RingView {
  return {
    blocked: [],
    cid: 'cid-r1',
    createdAt: '2026-01-01T00:00:00.000Z',
    did: GROUP,
    groupHost: 'did:web:groups.test',
    joinPolicy: 'group',
    members: [],
    name: 'Club',
    pending: [],
    rkey: 'r1',
    uri: `at://${GROUP}/space.webring.ring/r1`,
    ...overrides,
  }
}

function useBackend() {
  const backend = {
    deleteSite: vi.fn(async () => {}),
    discover: vi.fn(async () => [{ authority: GROUP, skey: 'r1' }]),
    join: vi.fn(async (): Promise<'admitted' | 'pending'> => 'admitted'),
    leave: vi.fn(async () => {}),
    putSite: vi.fn(async (..._args: unknown[]) => {}),
  }
  _setGroupBackend(backend)
  return backend
}

function button(page: VueWrapper, label: string) {
  return page.findAll('button').find((element) => element.text() === label)
}

beforeEach(() => {
  vi.clearAllMocks()
  oauth.client.signInPopup.mockImplementation(async () => createSession(GROUP))
  oauth.client.restore.mockImplementation(async (did: string) => createSession(did))
  airspaces.group = createFakeAirspace(GROUP)
  _setOAuth(oauth as never)
})

describe('managing as a group', () => {
  it('signs in as the group in a popup and keeps the own session', async () => {
    signIn()
    expect(await useGroupRings().connectGroup('club.test')).toBe(GROUP)
    expect(oauth.client.signInPopup).toHaveBeenCalledWith(
      'club.test',
      expect.objectContaining({ scope: expect.stringContaining('space:space.webring.group?manage=create') }),
    )
    expect(oauth.client.restore).toHaveBeenLastCalledWith('did:plc:me', false)
    expect(useAuthUser().value?.did).toBe('did:plc:me')
    expect(useConnectedGroups().value).toEqual([GROUP])
    expect(rememberedGroups()).toEqual([GROUP])
  })

  it('refuses the own account before opening a popup', async () => {
    signIn()
    await expect(useGroupRings().connectGroup('ME.test')).rejects.toMatchObject({ error: 'UnsupportedPolicy' })
    expect(oauth.client.signInPopup).not.toHaveBeenCalled()
  })

  it('restores the own session when the group says no', async () => {
    signIn()
    oauth.client.signInPopup.mockRejectedValueOnce(new Error('denied'))
    await expect(useGroupRings().connectGroup('club.test')).rejects.toThrow('denied')
    expect(oauth.client.restore).toHaveBeenLastCalledWith('did:plc:me', false)
    expect(useConnectedGroups().value).toEqual([])
  })

  function cancelWhileOpening() {
    const controller = new AbortController()
    const session = createSession(GROUP)
    oauth.client.signInPopup.mockResolvedValueOnce(session)
    oauth.client.restore.mockImplementationOnce(async (did: string) => {
      controller.abort()
      return createSession(did)
    })
    return { session, signal: controller.signal }
  }

  it('ends the session of the group when cancelled while it opens', async () => {
    signIn()
    const { session, signal } = cancelWhileOpening()
    await expect(useGroupRings().connectGroup('club.test', signal)).rejects.toThrow()
    expect(session.signOut).toHaveBeenCalledOnce()
    expect(useConnectedGroups().value).toEqual([])
    expect(rememberedGroups()).toEqual([])
  })

  it('keeps the session of a remembered group when cancelled', async () => {
    signIn()
    rememberGroup(GROUP)
    const { session, signal } = cancelWhileOpening()
    await expect(useGroupRings().connectGroup('club.test', signal)).rejects.toThrow()
    expect(session.signOut).not.toHaveBeenCalled()
    expect(rememberedGroups()).toEqual([GROUP])
  })

  it('picks up a remembered group and keeps it when that fails', async () => {
    signIn()
    const { restoreGroup } = useGroupRings()
    await restoreGroup(GROUP)
    expect(oauth.client.restore).not.toHaveBeenCalled()
    rememberGroup(GROUP)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    oauth.client.restore.mockRejectedValueOnce(new Error('offline'))
    await restoreGroup(GROUP)
    expect(warn).toHaveBeenCalledOnce()
    expect(rememberedGroups()).toEqual([GROUP])
    await restoreGroup(GROUP)
    expect(useConnectedGroups().value).toEqual([GROUP])
  })

  it('revokes the groups when signing out', async () => {
    rememberGroup(GROUP)
    await disconnectGroups(oauth as never)
    expect(oauth.revoke).toHaveBeenCalledWith(GROUP)
    expect(rememberedGroups()).toEqual([])
  })
})

describe('group rings', () => {
  function connect() {
    const airspace = createFakeAirspace(GROUP)
    _setGroupAccount(GROUP, { airspace: airspace as never, ...spaces })
    return airspace
  }

  it('creates the space and the ring with the same key in the account of the group', async () => {
    const mine = signIn()
    const airspace = connect()
    const ref = await useGroupRings().createGroupRing(GROUP, { ...INPUT, group: 'club.test' })
    expect(spaces.createSpace).toHaveBeenCalledWith(ref.skey)
    const stored = airspace.ring.rows.get(ref.skey)
    expect(stored).toMatchObject({ directory: 'https://webring.space', joinPolicy: 'group', name: 'Club' })
    expect(stored).not.toHaveProperty('group')
    expect(mine.ring.rows.size).toBe(0)
  })

  it('removes the space again when the ring could not be saved', async () => {
    signIn()
    connect().ring.put.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(useGroupRings().createGroupRing(GROUP, INPUT)).rejects.toThrow('Forbidden')
    expect(spaces.deleteSpace).toHaveBeenCalledOnce()
  })

  it('deletes the ring together with its space', async () => {
    signIn()
    const airspace = connect()
    airspace.ring.rows.set('r1', {})
    await useGroupRings().deleteGroupRing(ring())
    expect(airspace.ring.rows.size).toBe(0)
    expect(spaces.deleteSpace).toHaveBeenCalledWith('r1')
  })

  it('needs the group to be connected', async () => {
    signIn()
    await expect(useGroupRings().createGroupRing(GROUP, INPUT)).rejects.toThrow('Sign in as the group')
  })

  it('adds, edits and removes a site once the group lets the visitor in', async () => {
    signIn()
    const backend = useBackend()
    const { joinGroupRing, leaveGroupRing, updateGroupSite } = useGroupRings()
    const ref = { authority: GROUP, skey: 'r1' }
    const site = await joinGroupRing(ring(), SITE)
    expect(backend.join).toHaveBeenCalledWith(GROUP, 'did:web:groups.test')
    expect(backend.putSite).toHaveBeenCalledWith(ref, expect.any(String), { ...SITE, createdAt: site!.createdAt })
    await updateGroupSite(ring(), site!.uri, { ...SITE, title: 'New' }, site!.createdAt)
    const rkey = site!.uri.split('/').pop()
    expect(backend.putSite).toHaveBeenLastCalledWith(ref, rkey, expect.objectContaining({ title: 'New' }))
    await leaveGroupRing(ring(), site!.uri)
    expect(backend.deleteSite).toHaveBeenCalledWith(ref, rkey)
  })

  it('saves nothing while the request is waiting or the host is unknown', async () => {
    signIn()
    const backend = useBackend()
    backend.join.mockResolvedValueOnce('pending')
    expect(await useGroupRings().joinGroupRing(ring(), SITE)).toBeNull()
    await expect(useGroupRings().joinGroupRing(ring({ groupHost: undefined }), SITE)).rejects.toThrow('did not answer')
    expect(backend.putSite).not.toHaveBeenCalled()
  })
})

describe('ring form', () => {
  it('asks for the group and leaves out what the group decides', async () => {
    const form = await mountSuspended(RingForm, { props: { submitLabel: 'Create' } })
    expect(form.text()).toContain('Who can join')
    await form.get('input[value="private"]').setValue()
    await form.get('input[type="radio"][value="group"]').setValue()
    expect(form.text()).not.toContain('Who can join')
    expect(form.find('input[value="private"]').exists()).toBe(false)
    await form.get('input[name="name"]').setValue('Club')
    await form.get('form').trigger('submit')
    expect(form.emitted('submit')).toBeUndefined()
    expect(form.text()).toContain('Enter the handle of the group.')
    await form.get('input[name="group"]').setValue('@club.test')
    await form.get('form').trigger('submit')
    expect(form.emitted('submit')![0]).toEqual([
      expect.objectContaining({ group: 'club.test', joinPolicy: 'group', visibility: 'listed' }),
    ])
  })
})

describe('group ring page', () => {
  async function open(rkey: string) {
    registerEndpoint(`/api/rings/club.test/${rkey}`, () => ring({ rkey }))
    signIn()
    const page = await mountSuspended(RingPage, { route: `/ring/club.test/${rkey}` })
    useHydrated().value = true
    await vi.waitFor(() => expect(button(page, 'Join with your site')).toBeDefined())
    return page
  }

  async function submitSite(page: VueWrapper) {
    await button(page, 'Join with your site')!.trigger('click')
    await page.get('input[name="url"]').setValue(SITE.url)
    await page.get('input[name="title"]').setValue(SITE.title)
    await page.findAll('form').at(-1)!.trigger('submit')
  }

  it('lists the site right after joining', async () => {
    useBackend()
    const page = await open('joins')
    useGroupAccess().value = 'granted'
    expect(page.text()).toContain('For members of a group')
    await submitSite(page)
    await vi.waitFor(() => expect(page.text()).toContain('Your site'))
    expect(page.text()).toContain('Listed')
    page.unmount()
  })

  it('says so when the group has to let the visitor in first', async () => {
    useBackend().join.mockResolvedValueOnce('pending')
    const page = await open('waits')
    useGroupAccess().value = 'granted'
    await submitSite(page)
    await vi.waitFor(() => expect(page.text()).toContain('You asked to join the group.'))
    page.unmount()
  })

  it('asks for permission before showing the form', async () => {
    const page = await open('asks')
    useGroupAccess().value = 'missing'
    await button(page, 'Join with your site')!.trigger('click')
    expect(button(page, 'Allow group rings')).toBeDefined()
    expect(page.find('input[name="url"]').exists()).toBe(false)
    page.unmount()
  })

  it('shows the owner controls after signing in as the group', async () => {
    const page = await open('manages')
    expect(button(page, 'Edit ring')).toBeUndefined()
    await button(page, 'Manage as the group')!.trigger('click')
    await vi.waitFor(() => expect(button(page, 'Edit ring')).toBeDefined())
    expect(button(page, 'Manage as the group')).toBeUndefined()
    page.unmount()
  })
})

describe('blocked accounts', () => {
  it('cannot join from the page of the ring', async () => {
    registerEndpoint('/api/rings/club.test/blocks', () => ring({ blocked: ['did:plc:me'], rkey: 'blocks' }))
    signIn()
    const page = await mountSuspended(RingPage, { route: '/ring/club.test/blocks' })
    useHydrated().value = true
    await vi.waitFor(() => expect(button(page, 'Manage as the group')).toBeDefined())
    expect(button(page, 'Join with your site')).toBeUndefined()
    page.unmount()
  })
})

describe('list of group rings', () => {
  it('shows only rings that still list the site', async () => {
    signIn()
    const backend = useBackend()
    backend.discover.mockResolvedValue([
      { authority: GROUP, skey: 'mine' },
      { authority: GROUP, skey: 'left' },
    ])
    const member = { cid: '', did: 'did:plc:me', joinedAt: '1', uri: 'x', ...SITE }
    registerEndpoint(`/api/rings/${GROUP}/mine`, () => ring({ members: [member], name: 'Mine' }))
    registerEndpoint(`/api/rings/${GROUP}/left`, () => ring({ name: 'Left' }))
    useGroupAccess().value = 'granted'
    const list = await mountSuspended(GroupRingList)
    await vi.waitFor(() => expect(list.text()).toContain('Mine'))
    expect(list.text()).not.toContain('Left')
  })
})

describe('deleting all data', () => {
  it('removes the sites from every group ring', async () => {
    vi.stubGlobal('location', { ...window.location, href: '' })
    signIn()
    const backend = useBackend()
    await useDeleteAllData().deleteAll()
    expect(backend.leave).toHaveBeenCalledWith({ authority: GROUP, skey: 'r1' })
  })
})
