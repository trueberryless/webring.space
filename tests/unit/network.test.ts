import { describe, expect, it, vi } from 'vitest'
import { createNetwork } from '~~/server/utils/network'

function reply(routes: Record<string, unknown[]>) {
  return vi.fn(async (url: string) => {
    const { pathname } = new URL(url)
    const queue = routes[pathname]
    const next = queue?.shift()
    if (next === undefined) return new Response('', { status: 404 })
    if (typeof next === 'number') return new Response('', { status: next })
    return Response.json(next)
  })
}

describe('createNetwork', () => {
  it('resolves identities and drops invalid handles', async () => {
    const fetcher = reply({
      '/xrpc/com.bad-example.identity.resolveMiniDoc': [
        { did: 'did:plc:a', handle: 'a.test', pds: 'https://pds.test' },
        { did: 'did:plc:b', handle: 'handle.invalid', pds: 'https://pds.test' },
        { did: 'did:plc:c' },
      ],
    })
    const net = createNetwork(fetcher)
    expect(await net.resolveIdentity('a.test')).toEqual({ did: 'did:plc:a', handle: 'a.test', pds: 'https://pds.test' })
    expect(await net.resolveIdentity('did:plc:b')).toEqual({ did: 'did:plc:b', pds: 'https://pds.test' })
    expect(await net.resolveIdentity('did:plc:c')).toBeNull()
    expect(await net.resolveIdentity('missing.test')).toBeNull()
  })

  it('reads single records and rejects malformed URIs', async () => {
    const fetcher = reply({
      '/xrpc/com.atproto.repo.getRecord': [{ uri: 'at://a/b/c', cid: 'x', value: { ok: 1 } }, { uri: 'at://a/b/c' }],
    })
    const net = createNetwork(fetcher)
    expect(await net.getRecord('at://a/b/c')).toEqual({ uri: 'at://a/b/c', cid: 'x', value: { ok: 1 } })
    expect(await net.getRecord('at://a/b/c')).toBeNull()
    expect(await net.getRecord('at://a')).toBeNull()
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('follows cursors for records and backlinks', async () => {
    const record = (n: number) => ({ uri: `at://a/c/${n}`, cid: 'x', value: {} })
    const link = (rkey: string) => ({ did: 'did:plc:a', collection: 'c', rkey })
    const fetcher = reply({
      '/xrpc/com.atproto.repo.listRecords': [
        { records: [record(1)], cursor: 'n' },
        { records: [record(2)], cursor: 'n' },
        { records: [] },
      ],
      '/xrpc/blue.microcosm.links.getBacklinks': [
        { records: [link('1')], cursor: 'n' },
        { records: [link('2')], cursor: null },
      ],
    })
    const net = createNetwork(fetcher)
    expect(await net.listRecords({ did: 'did:plc:a', pds: 'https://pds.test' }, 'c')).toHaveLength(2)
    expect(await net.backlinks('at://x', 'c:ring.uri')).toEqual([link('1'), link('2')])
    expect(String(fetcher.mock.calls.find(([u]) => u.includes('listRecords') && u.includes('cursor'))?.[0])).toContain(
      'cursor=n',
    )
  })

  it('throws on server errors', async () => {
    const net = createNetwork(reply({ '/xrpc/com.atproto.repo.getRecord': [500] }))
    await expect(net.getRecord('at://a/b/c')).rejects.toThrow('500')
  })
})
