import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGroupSource } from '~~/server/utils/group-space'
import { parseHidden } from '~~/server/utils/hidden'
import { createRings } from '~~/server/utils/rings'
import { groupAccountScopes, groupScopes, hasGroupScopes, scopes } from '~~/shared/atproto/collections'
import { clientMetadataOptions } from '~~/shared/atproto/oauth'
import { groupMembers, groupSiteUri, parseGroupSiteUri, parseGroupSpaceUri } from '~~/shared/webring/group'
import { createGroupBackend, createGroupSpaces } from '~/utils/group-backend'
import { groupErrorKey } from '~/utils/group-rings'
import { createLexMocks, lexSpaceModule, sitePages } from '../support/lex-space'
import { createFakeNetwork } from '../support/network'

const lex = vi.hoisted(() => ({ current: null as unknown as ReturnType<typeof createLexMocks> }))
const safeFetch = vi.hoisted(() => vi.fn())

vi.mock('@atproto-labs/fetch-node', () => ({ safeFetchWrap: () => safeFetch }))
vi.mock('@atproto/lex-client', () => ({
  Client: class {
    agent = { did: 'did:plc:me' }
    call = (method: (options: unknown) => unknown, options: unknown) => method(options)
  },
}))
vi.mock('@atproto/lex-schema', async (importOriginal) => {
  const original = await importOriginal<typeof import('@atproto/lex-schema')>()
  return { ...original, l: { ...original.l, space: (key: string, type: string) => ({ key, type }) } }
})
vi.mock('@atproto/lex-space', async () => {
  const support = await import('../support/lex-space')
  lex.current = support.createLexMocks()
  return lexSpaceModule(lex.current)
})

const REF = { authority: 'did:plc:group', skey: '3ring' }
const SPACE = 'at:space/did:plc:group/space.webring.group/3ring'
const RING = 'at://did:plc:group/space.webring.ring/3ring'
const GROUP = { did: 'did:plc:group', handle: 'club.test', pds: 'https://groups.test' }
const site = (repo: string, url: string, createdAt: string) => ({
  repo,
  rkey: 's1',
  value: { createdAt, title: url, url },
})

beforeAll(async () => {
  await import('@atproto/lex-space')
})

beforeEach(() => vi.clearAllMocks())

describe('group addresses', () => {
  it('builds and parses space and site addresses', () => {
    const uri = groupSiteUri(REF, 'did:plc:a', 's1')
    expect(uri).toBe(`${SPACE}/did:plc:a/space.webring.site/s1`)
    expect(parseGroupSiteUri(uri)).toEqual({ ...REF, repo: 'did:plc:a', rkey: 's1' })
    expect(parseGroupSpaceUri(SPACE)).toEqual(REF)
    expect(parseGroupSpaceUri('at:space/did:plc:group/space.webring.private/3ring')).toBeNull()
    expect(parseGroupSiteUri('at://did:plc:a/space.webring.site/s1')).toBeNull()
  })

  it('drops broken site records', () => {
    expect(groupMembers(REF, [{ repo: 'did:plc:a', rkey: 's1', value: { url: 'javascript:alert(1)' } }])).toEqual([])
  })
})

describe('group scopes', () => {
  it('asks people for group access and leaves the scopes of the group account to its own sign-in', () => {
    expect(scopes).toEqual(expect.arrayContaining(groupScopes))
    const declared = clientMetadataOptions('https://webring.space').scopes
    expect(declared).toEqual(expect.arrayContaining([...scopes, ...groupAccountScopes]))
    expect(scopes.some((scope) => scope.startsWith('space:space.webring.group?manage'))).toBe(false)
  })

  it('detects whether group access was granted', () => {
    expect(hasGroupScopes(scopes.join(' '))).toBe(true)
    expect(hasGroupScopes(scopes.filter((scope) => !scope.startsWith('rpc:')).join(' '))).toBe(false)
    expect(hasGroupScopes('atproto rpc:org.atgrp.requestJoin?aud=*')).toBe(false)
    expect(hasGroupScopes(null)).toBe(false)
  })
})

describe('groupErrorKey', () => {
  it('explains the errors people can act on', () => {
    expect(groupErrorKey({ error: 'JoinClosed' })).toBe('closed')
    expect(groupErrorKey({ error: 'UnsupportedPolicy' })).toBe('notGroup')
    expect(groupErrorKey({ params: new URLSearchParams({ error: 'access_denied' }) })).toBe('notAdmin')
    expect(groupErrorKey(new Error('offline'))).toBeNull()
    expect(groupErrorKey(undefined)).toBeNull()
  })
})

describe('createGroupSource', () => {
  it('reads the sites of every writer without an account', async () => {
    lex.current.space.listRecords.mockImplementation(
      sitePages({ 'did:plc:friend': [{ rkey: 's1', value: { url: 'https://friend.test' } }] }),
    )
    expect(await createGroupSource().read(REF)).toEqual([
      { repo: 'did:plc:friend', rkey: 's1', value: { url: 'https://friend.test' } },
    ])
    expect(lex.current.openSpace).toHaveBeenCalledWith(expect.anything(), SPACE, { fetch: safeFetch })
  })

  it('skips members whose server does not answer', async () => {
    lex.current.space.listRecords.mockImplementation(sitePages({}))
    expect(await createGroupSource().read(REF)).toEqual([])
  })

  it('keeps the sites it could read when many servers hang', async () => {
    const controller = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(controller.signal)
    const hanging = Array.from({ length: 9 }, (_, index) => `did:plc:hanging${index}`)
    lex.current.space.writers.mockImplementationOnce(async function* () {
      for (const repo of [...hanging, 'did:plc:friend']) yield { $type: 'com.atproto.space.defs#repoWrite', repo }
    })
    lex.current.space.listRecords.mockImplementation(
      async ({ repo, signal }: { repo: string; signal: AbortSignal }) => {
        if (repo === 'did:plc:friend')
          return { body: { records: [{ rkey: 's1', value: { url: 'https://friend.test' } }] } }
        return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
      },
    )
    const reading = createGroupSource().read(REF)
    reading.catch(() => undefined)
    await vi.waitFor(() => expect(lex.current.space.listRecords.mock.calls.length).toBeGreaterThanOrEqual(8))
    await new Promise((resolve) => setTimeout(resolve))
    controller.abort()
    expect((await reading).map((record) => record.repo)).toEqual(['did:plc:friend'])
  })

  it('fails when it runs out of time before reading any site', async () => {
    const controller = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(controller.signal)
    lex.current.space.listRecords.mockImplementation(async () => {
      controller.abort()
      throw new Error('aborted')
    })
    await expect(createGroupSource().read(REF)).rejects.toThrow('aborted')
  })

  it('is empty once the space is gone and fails when the host does', async () => {
    const fail = (error: Error) =>
      lex.current.space.writers.mockImplementationOnce(() => {
        throw error
      })
    fail(Object.assign(new Error('gone'), { error: 'SpaceNotFound' }))
    expect(await createGroupSource().read(REF)).toEqual([])
    fail(new Error('timeout'))
    await expect(createGroupSource().read(REF)).rejects.toThrow('timeout')
  })
})

describe('group rings in the appview', () => {
  const records = [
    site('did:plc:b', 'https://b.test/', '2'),
    site('did:plc:a', 'https://a.test/', '1'),
    site('did:plc:blocked', 'https://blocked.test/', '3'),
  ]

  function network() {
    return createFakeNetwork({
      identities: [GROUP],
      pages: { 'https://a.test/': '<a href="https://webring.space/go/did:plc:group/3ring/next">Next</a>' },
      records: [
        {
          cid: 'cid-ring',
          uri: RING,
          value: { createdAt: '0', directory: 'https://webring.space', joinPolicy: 'group', name: 'Club' },
        },
        {
          cid: 'c',
          uri: 'at://did:plc:group/space.webring.block/x',
          value: { ring: { cid: 'cid-ring', uri: RING }, subject: 'did:plc:blocked' },
        },
      ],
      backlinks: {
        'https://webring.space': [{ collection: 'space.webring.ring', did: GROUP.did, rkey: '3ring' }],
      },
    })
  }

  const groups = { read: vi.fn(async () => records) }

  it('lists the sites in the space without the removed accounts', async () => {
    const ring = await createRings(network(), undefined, groups).ring('club.test', '3ring')
    expect(groups.read).toHaveBeenCalledWith(REF)
    expect(ring).toMatchObject({
      blocked: ['did:plc:blocked'],
      groupHost: 'did:web:groups.test',
      handle: 'club.test',
      joinPolicy: 'group',
      pending: [],
    })
    expect(ring!.members.map((member) => member.url)).toEqual(['https://a.test/', 'https://b.test/'])
  })

  it('shows group rings in the directory', async () => {
    const [summary] = await createRings(network(), undefined, groups).listRings()
    expect(summary).toMatchObject({ joinPolicy: 'group', memberCount: 2, name: 'Club' })
  })

  it('hides the sites of hidden accounts', async () => {
    const ring = await createRings(network(), parseHidden('did:plc:a'), groups).ring('club.test', '3ring')
    expect(ring!.members.map((member) => member.did)).toEqual(['did:plc:b'])
  })

  it('checks the current address of a site when asked for fresh data', async () => {
    const moved = createFakeNetwork()
    const net = { ...network(), readPage: vi.fn(moved.readPage) }
    const read = vi.fn(async () => [site('did:plc:a', 'https://old.test/', '1')])
    const rings = createRings(net, undefined, { read })
    const uri = groupSiteUri(REF, 'did:plc:a', 's1')
    await rings.links('club.test', '3ring', uri)
    read.mockResolvedValue([site('did:plc:a', 'https://new.test/', '1')])
    await rings.links('club.test', '3ring', uri, true)
    expect(net.readPage.mock.calls).toEqual([['https://old.test/'], ['https://new.test/']])
  })

  it('checks the links of sites in the space', async () => {
    const rings = createRings(network(), undefined, groups)
    expect(await rings.links('club.test', '3ring', groupSiteUri(REF, 'did:plc:a', 's1'))).toMatchObject({
      status: 'found',
    })
    expect(await rings.links('club.test', '3ring', groupSiteUri(REF, 'did:plc:nobody', 's1'))).toBeNull()
    const hidden = createRings(network(), parseHidden('did:plc:a'), groups)
    expect(await hidden.links('club.test', '3ring', groupSiteUri(REF, 'did:plc:a', 's1'))).toBeNull()
  })
})

describe('createGroupBackend', () => {
  function session(status: number, body: unknown) {
    const fetchHandler = vi.fn(async () => Response.json(body, { status }))
    return { did: 'did:plc:me', fetchHandler }
  }

  beforeEach(() => {
    Object.assign(lex.current.space, { createRecord: vi.fn(async () => ({})) })
  })

  it('joins the group through the PDS and confirms the membership', async () => {
    const me = session(200, { status: 'admitted' })
    const backend = await createGroupBackend(me as never)
    expect(await backend.join('did:plc:group', 'did:web:groups.test')).toBe('admitted')
    expect(me.fetchHandler).toHaveBeenCalledWith(
      '/xrpc/org.atgrp.requestJoin',
      expect.objectContaining({
        body: '{"group":"did:plc:group"}',
        headers: expect.objectContaining({ 'atproto-proxy': 'did:web:groups.test#atgrp' }),
      }),
    )
    expect(lex.current.openSpace).toHaveBeenCalledWith(
      expect.anything(),
      'at:space/did:plc:group/org.atgrp.members/self',
      expect.anything(),
    )
    expect((lex.current.space as unknown as { createRecord: unknown }).createRecord).toHaveBeenCalledWith(
      expect.objectContaining({ $type: 'org.atgrp.confirmation' }),
      'self',
    )
  })

  it('stays a member when the confirmation already exists', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    Object.assign(lex.current.space, { createRecord: vi.fn(async () => Promise.reject(new Error('exists'))) })
    const backend = await createGroupBackend(session(200, { status: 'admitted' }) as never)
    expect(await backend.join('did:plc:group', 'did:web:groups.test')).toBe('admitted')
    expect(warn).toHaveBeenCalledOnce()
  })

  it('reports waiting requests and closed groups', async () => {
    const waiting = await createGroupBackend(session(200, { status: 'pending' }) as never)
    expect(await waiting.join('did:plc:group', 'did:web:groups.test')).toBe('pending')
    const closed = await createGroupBackend(session(400, { error: 'JoinClosed', message: 'Closed' }) as never)
    await expect(closed.join('did:plc:group', 'did:web:groups.test')).rejects.toMatchObject({ error: 'JoinClosed' })
  })

  it('saves, removes and finds sites in group spaces', async () => {
    lex.current.listSpaces
      .mockResolvedValueOnce({ cursor: 'next', spaces: [{ space: SPACE }] })
      .mockResolvedValueOnce({ spaces: [] })
    const backend = await createGroupBackend(session(200, {}) as never)
    await backend.putSite(REF, 's1', { url: 'https://me.test' })
    expect(lex.current.space.putRecord).toHaveBeenCalledWith(
      { $type: 'space.webring.site', url: 'https://me.test' },
      's1',
    )
    await backend.deleteSite(REF, 's1')
    expect(lex.current.space.deleteRecord).toHaveBeenCalledWith('space.webring.site', 's1')
    await backend.leave(REF)
    expect(lex.current.space.clearRecords).toHaveBeenCalledOnce()
    expect(await backend.discover()).toEqual([REF])
  })
})

describe('createGroupSpaces', () => {
  it('opens the space to readers and lets members and admins write', async () => {
    const spaces = await createGroupSpaces({} as never)
    await spaces.createSpace('3ring')
    expect(lex.current.createSpace).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
      policy: {
        $type: 'org.atgrp.policy',
        grants: [
          { read: true, role: 'admin', write: true },
          { read: true, role: 'member', write: true },
        ],
        publicRead: true,
      },
      skey: '3ring',
    })
    await spaces.deleteSpace('3ring')
    expect(lex.current.manager.deleteSpace).toHaveBeenCalledOnce()
  })
})
