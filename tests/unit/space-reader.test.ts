import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPrivateRings } from '~~/server/utils/private'
import { createSpaceSource } from '~~/server/utils/space-reader'
import { createLexMocks, lexSpaceModule, sitePages } from '../support/lex-space'
import { createFakeNetwork } from '../support/network'

const lex = vi.hoisted(() => ({ current: null as unknown as ReturnType<typeof createLexMocks> }))
const login = vi.hoisted(() => vi.fn(async (options: unknown) => ({ options })))

const guarded = vi.hoisted(() => vi.fn())

vi.mock('@atproto-labs/fetch-node', () => ({ safeFetchWrap: () => guarded }))
vi.mock('airspace', () => ({ passwordSession: login }))
vi.mock('@atproto/lex-client', () => ({
  Client: class {
    agent: unknown
    constructor(session: unknown) {
      this.agent = { session }
    }
  },
}))
vi.mock('@atproto/lex-schema', () => ({ l: { space: (key: string, type: string) => ({ key, type }) } }))
vi.mock('@atproto/lex-space', async () => {
  const support = await import('../support/lex-space')
  lex.current = support.createLexMocks()
  return lexSpaceModule(lex.current)
})

const ACCOUNT = { did: 'did:plc:appview', handle: 'webring.space', pds: 'https://pds.test' }
const REF = { authority: 'did:plc:owner', skey: '3ring' }

beforeAll(async () => {
  await import('@atproto/lex-space')
})

beforeEach(() => vi.clearAllMocks())

describe('createSpaceSource', () => {
  it('is off until an appview account is configured', () => {
    expect(createSpaceSource(createFakeNetwork(), { identifier: '', password: '' })).toBeNull()
  })

  it('signs in once and reads the ring with a delegation token', async () => {
    lex.current.space.listRecords.mockImplementation(
      sitePages({
        'did:plc:owner': [{ rkey: 's1', value: { url: 'https://owner.test', createdAt: '1' } }],
        'did:plc:friend': [{ rkey: 's2', value: { url: 'https://friend.test', createdAt: '2' } }],
      }),
    )
    const source = createSpaceSource(createFakeNetwork({ identities: [ACCOUNT] }), {
      identifier: 'webring.space',
      password: 'app-password',
    })!
    const rings = createPrivateRings(source)
    const ring = await rings.ring(REF)
    await source.read(REF)
    expect(login).toHaveBeenCalledOnce()
    expect(login).toHaveBeenCalledWith({
      service: 'https://pds.test',
      identifier: 'did:plc:appview',
      password: 'app-password',
    })
    expect(lex.current.delegation).toHaveBeenCalled()
    expect(lex.current.openSpace).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ fetch: guarded }),
    )
    expect(ring).toMatchObject({ name: 'Secret', joinPolicy: 'invite', did: 'did:plc:owner', rkey: '3ring' })
    expect(ring!.members.map((m) => m.url)).toEqual(['https://owner.test/', 'https://friend.test/'])
  })

  it('tries signing in again after a failure', async () => {
    const source = createSpaceSource(createFakeNetwork(), { identifier: 'nobody.test', password: 'x' })!
    await expect(source.read(REF)).rejects.toThrow('nobody.test')
    await expect(source.read(REF)).rejects.toThrow('nobody.test')
  })
})

describe('createPrivateRings', () => {
  it('has no rings without a source and caches what it reads', async () => {
    expect(await createPrivateRings(null).ring(REF)).toBeNull()
    const read = vi.fn(async () => ({ ring: { name: 'R', createdAt: '1' }, sites: [] }))
    const rings = createPrivateRings({ read })
    await rings.ring(REF)
    await rings.ring(REF)
    await rings.ring(REF, true)
    expect(read).toHaveBeenCalledTimes(2)
    expect(await createPrivateRings({ read: async () => null }).ring(REF)).toBeNull()
  })
})
