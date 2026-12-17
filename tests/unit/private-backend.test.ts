import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPrivateBackend } from '~/utils/private-backend'
import { createLexMocks, lexSpaceModule, sitePages } from '../support/lex-space'

const lex = vi.hoisted(() => ({ current: null as unknown as ReturnType<typeof createLexMocks> }))

vi.mock('@atproto/lex-client', () => ({
  Client: class {
    agent = { did: 'did:plc:me' }
    did = 'did:plc:me'
  },
}))
vi.mock('@atproto/lex-schema', () => ({ l: { space: (key: string, type: string) => ({ key, type }) } }))
vi.mock('@atproto/lex-space', async () => {
  const support = await import('../support/lex-space')
  lex.current = support.createLexMocks()
  return lexSpaceModule(lex.current)
})

const REF = { authority: 'did:plc:me', skey: '3ring' }

beforeEach(() => vi.clearAllMocks())

describe('createPrivateBackend', () => {
  it('creates the space, lets the appview read it and writes the ring', async () => {
    const backend = await createPrivateBackend({} as never)
    await backend.create(REF, { name: 'Secret' }, ['did:plc:appview'])
    expect(lex.current.createSpace).toHaveBeenCalledWith(
      expect.anything(),
      { main: { key: 'tid', type: 'space.webring.private' } },
      expect.objectContaining({ skey: '3ring' }),
    )
    expect(lex.current.policy.putMembers).toHaveBeenCalledWith([{ did: 'did:plc:appview', read: true, write: false }])
    expect(lex.current.space.putRecord).toHaveBeenCalledWith({ name: 'Secret', $type: 'space.webring.ring' }, '3ring')
  })

  it('skips the reader when no appview account is set up', async () => {
    const backend = await createPrivateBackend({} as never)
    await backend.create(REF, { name: 'Secret' }, [])
    expect(lex.current.policy.putMembers).not.toHaveBeenCalled()
  })

  it('discovers private rings across pages', async () => {
    lex.current.listSpaces
      .mockResolvedValueOnce({
        spaces: [
          { space: 'at:space/did:plc:me/space.webring.private/3a' },
          { space: 'at:space/did:plc:me/space.webring.vault/self' },
        ],
        cursor: 'next',
      })
      .mockResolvedValueOnce({ spaces: [{ space: 'at:space/did:plc:owner/space.webring.private/3b' }] })
      .mockResolvedValueOnce({ spaces: [] })
    const backend = await createPrivateBackend({} as never)
    expect(await backend.discover()).toEqual([
      { authority: 'did:plc:me', skey: '3a' },
      { authority: 'did:plc:owner', skey: '3b' },
    ])
  })

  it('reads the ring and the sites of every writer', async () => {
    lex.current.space.listRecords.mockImplementation(
      sitePages({
        'did:plc:me': [{ rkey: 's1', value: { url: 'https://me.test' } }],
        'did:plc:friend': [
          { rkey: 's2', value: { url: 'https://friend.test' } },
          { rkey: 's3', value: null },
        ],
      }),
    )
    const backend = await createPrivateBackend({} as never)
    const data = await backend.read(REF)
    expect(data.ring).toMatchObject({ name: 'Secret' })
    expect(data.sites.map((s) => `${s.repo} ${s.rkey}`).sort()).toEqual(['did:plc:friend s2', 'did:plc:me s1'])
  })

  it('manages members, sites and the space', async () => {
    const backend = await createPrivateBackend({} as never)
    await backend.invite(REF, 'did:plc:friend')
    expect(lex.current.policy.putMembers).toHaveBeenCalledWith([{ did: 'did:plc:friend', read: true, write: true }])
    expect(await backend.members(REF)).toEqual([
      { did: 'did:plc:friend', read: true, write: true },
      { did: 'did:plc:appview', read: true, write: true },
    ])
    await backend.remove(REF, 'did:plc:friend')
    expect(lex.current.policy.removeMembers).toHaveBeenCalledWith(['did:plc:friend'])
    await backend.putRing(REF, { name: 'Renamed' })
    await backend.putSite(REF, 's1', { url: 'https://me.test' })
    expect(lex.current.space.putRecord).toHaveBeenCalledWith(
      { url: 'https://me.test', $type: 'space.webring.site' },
      's1',
    )
    await backend.deleteSite(REF, 's1')
    expect(lex.current.space.deleteRecord).toHaveBeenCalledWith('space.webring.site', 's1')
    await backend.leave(REF)
    expect(lex.current.space.clearRecords).toHaveBeenCalled()
    await backend.destroy(REF)
    expect(lex.current.manager.deleteSpace).toHaveBeenCalled()
  })
})
