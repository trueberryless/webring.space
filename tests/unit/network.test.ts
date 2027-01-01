import { describe, expect, it, vi } from 'vitest'
import type { Fetcher } from '~~/server/utils/network'
import { createNetwork, isPublicService } from '~~/server/utils/network'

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

const createNetworkWith = (fetcher: Fetcher) => createNetwork(fetcher, fetcher)

describe('createNetwork', () => {
  it('uses the guarded fetch for every request to the server of a member', async () => {
    const trusted = vi.fn(async () => Response.json({}))
    const guarded = vi.fn(async () => Response.json({}))
    const net = createNetwork(trusted, guarded)
    const member = { did: 'did:plc:a', pds: 'https://pds.test' }
    await net.describeHost(member.pds)
    await net.listRecords(member, 'c')
    await net.getBlob(member, 'x')
    expect(guarded).toHaveBeenCalledTimes(3)
    expect(trusted).not.toHaveBeenCalled()
  })

  it('does not read records from private addresses', async () => {
    const fetcher = vi.fn(async () => Response.json({ records: [{}] }))
    const net = createNetworkWith(fetcher)
    for (const pds of ['http://pds.test', 'https://127.0.0.1', 'https://[::1]', 'https://pds.internal']) {
      expect(await net.listRecords({ did: 'did:plc:a', pds }, 'c')).toEqual([])
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('asks a host for its DID', async () => {
    const net = createNetworkWith(reply({ '/xrpc/com.atproto.server.describeServer': [{ did: 'did:web:host.test' }] }))
    expect(await net.describeHost('https://host.test')).toBe('did:web:host.test')
    expect(await net.describeHost('https://host.test')).toBeNull()
    expect(await net.describeHost('http://127.0.0.1')).toBeNull()
  })

  it('resolves identities and drops invalid handles', async () => {
    const fetcher = reply({
      '/xrpc/com.bad-example.identity.resolveMiniDoc': [
        { did: 'did:plc:a', handle: 'a.test', pds: 'https://pds.test' },
        { did: 'did:plc:b', handle: 'handle.invalid', pds: 'https://pds.test' },
        { did: 'did:plc:c' },
      ],
    })
    const net = createNetworkWith(fetcher)
    expect(await net.resolveIdentity('a.test')).toEqual({ did: 'did:plc:a', handle: 'a.test', pds: 'https://pds.test' })
    expect(await net.resolveIdentity('did:plc:b')).toEqual({ did: 'did:plc:b', pds: 'https://pds.test' })
    expect(await net.resolveIdentity('did:plc:c')).toBeNull()
    expect(await net.resolveIdentity('missing.test')).toBeNull()
  })

  it('reads single records and rejects malformed URIs', async () => {
    const fetcher = reply({
      '/xrpc/com.atproto.repo.getRecord': [{ uri: 'at://a/b/c', cid: 'x', value: { ok: 1 } }, { uri: 'at://a/b/c' }],
    })
    const net = createNetworkWith(fetcher)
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
    const net = createNetworkWith(fetcher)
    expect(await net.listRecords({ did: 'did:plc:a', pds: 'https://pds.test' }, 'c')).toHaveLength(2)
    expect(await net.backlinks('at://x', 'c:ring.uri')).toEqual([link('1'), link('2')])
    expect(String(fetcher.mock.calls.find(([u]) => u.includes('listRecords') && u.includes('cursor'))?.[0])).toContain(
      'cursor=n',
    )
  })

  it('throws on server errors', async () => {
    const net = createNetworkWith(reply({ '/xrpc/com.atproto.repo.getRecord': [500] }))
    await expect(net.getRecord('at://a/b/c')).rejects.toThrow('500')
  })

  it('reads blobs from the PDS of the account', async () => {
    const fetcher = vi.fn(async (url: string) => {
      const { searchParams } = new URL(url)
      if (searchParams.get('cid') === 'missing') return new Response('', { status: 404 })
      if (searchParams.get('cid') === 'broken') return new Response('', { status: 502 })
      if (searchParams.get('cid') === 'huge') return new Response(new Uint8Array(1_000_001))
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } })
    })
    const net = createNetworkWith(fetcher)
    const pds = { did: 'did:plc:a', pds: 'https://pds.test' }
    expect(await net.getBlob(pds, 'ok')).toEqual({ bytes: new Uint8Array([1, 2, 3]), type: 'image/png' })
    expect(String(fetcher.mock.calls[0]![0])).toBe(
      'https://pds.test/xrpc/com.atproto.sync.getBlob?did=did%3Aplc%3Aa&cid=ok',
    )
    expect(await net.getBlob(pds, 'missing')).toBeNull()
    expect(await net.getBlob(pds, 'huge')).toBeNull()
    await expect(net.getBlob(pds, 'broken')).rejects.toThrow('502')
  })

  it('skips blobs announced as too large and services on private addresses', async () => {
    const fetcher = vi.fn(async () => new Response('x', { headers: { 'content-length': '2000000' } }))
    const net = createNetworkWith(fetcher)
    expect(await net.getBlob({ did: 'did:plc:a', pds: 'https://pds.test' }, 'x')).toBeNull()
    expect(await net.getBlob({ did: 'did:plc:a', pds: 'http://127.0.0.1:2583' }, 'x')).toBeNull()
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})

describe('readPage', () => {
  const pages = (fetcher: Fetcher) => createNetwork(fetch, fetcher)

  it('follows redirects and returns the page', async () => {
    const fetcher = vi.fn(async (url: string) =>
      url === 'https://a.test/'
        ? new Response('', { status: 301, headers: { location: '/home' } })
        : new Response('<p>hi</p>'),
    )
    expect(await pages(fetcher).readPage('https://a.test/')).toEqual({ html: '<p>hi</p>', url: 'https://a.test/home' })
    expect(fetcher).toHaveBeenLastCalledWith('https://a.test/home', expect.objectContaining({ redirect: 'manual' }))
  })

  it('never opens private addresses, not even through a redirect', async () => {
    const fetcher = vi.fn(async () => new Response('', { status: 302, headers: { location: 'http://127.0.0.1/' } }))
    const net = pages(fetcher)
    expect(await net.readPage('https://a.test/')).toBeNull()
    expect(fetcher).toHaveBeenCalledTimes(1)
    for (const url of ['http://localhost./', 'http://169.254.169.254/', 'file:///etc/passwd', 'https://u:p@a.test/']) {
      expect(await net.readPage(url)).toBeNull()
    }
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('gives up on errors and endless redirects', async () => {
    expect(await pages(async () => new Response('', { status: 500 })).readPage('https://a.test/')).toBeNull()
    const loop = vi.fn(async () => new Response('', { status: 302, headers: { location: '/' } }))
    expect(await pages(loop).readPage('https://a.test/')).toBeNull()
    expect(loop).toHaveBeenCalledTimes(6)
  })

  it('does not judge a page that is too large to read completely', async () => {
    const chunk = new Uint8Array(1_000_000).fill(97)
    const endless = new ReadableStream({ pull: (controller) => controller.enqueue(chunk) })
    expect(await pages(async () => new Response(endless)).readPage('https://a.test/')).toBeNull()
    expect(await pages(async () => new Response(null)).readPage('https://a.test/')).toEqual({
      html: '',
      url: 'https://a.test/',
    })
  })
})

describe('isPublicService', () => {
  it('only allows https hosts on the public internet', () => {
    expect(isPublicService('https://bsky.social')).toBe(true)
    expect(isPublicService('http://pds.test')).toBe(false)
    expect(isPublicService('https://localhost:2583')).toBe(false)
    expect(isPublicService('https://10.0.0.1')).toBe(false)
    expect(isPublicService('https://[::1]')).toBe(false)
    expect(isPublicService('https://pds.internal')).toBe(false)
    expect(isPublicService('https://user:pw@pds.test')).toBe(false)
    expect(isPublicService('not a url')).toBe(false)
  })
})
