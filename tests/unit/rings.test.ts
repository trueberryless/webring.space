import { describe, expect, it } from 'vitest'
import { parseHidden } from '~~/server/utils/hidden'
import { createRings } from '~~/server/utils/rings'
import { createFakeNetwork } from '../support/network'

const OWNER = { did: 'did:plc:owner', handle: 'owner.test', pds: 'https://pds.test' }
const ALICE = { did: 'did:plc:alice', handle: 'alice.test', pds: 'https://pds.test' }
const BOB = { did: 'did:plc:bob', pds: 'https://pds.test' }
const RING = 'at://did:plc:owner/space.webring.ring/r1'
const REF = { uri: RING, cid: 'cid-r1' }
const CID = 'bafkreibme22gw2h7y2h7tg2fhqotaqjucnbc24deqo72b6mkl2egezxhvy'

function siteRecord(did: string, rkey: string, url: string, createdAt: string, ring = REF) {
  return {
    uri: `at://${did}/space.webring.site/${rkey}`,
    cid: `cid-${rkey}`,
    value: { ring, url, title: rkey, createdAt },
  }
}

function network(joinPolicy: 'open' | 'approval' = 'approval') {
  return createFakeNetwork({
    identities: [OWNER, ALICE, BOB],
    records: [
      {
        uri: RING,
        cid: 'cid-r1',
        value: {
          name: 'Cozy',
          joinPolicy,
          directory: 'https://webring.space',
          createdAt: '2026-01-01',
          icon: { $type: 'blob', ref: { $link: CID }, mimeType: 'image/png', size: 4 },
          emblem: { name: 'sprite:cat' },
        },
      },
      {
        uri: 'at://did:plc:owner/space.webring.ring/hidden',
        cid: 'c',
        value: { name: 'Hidden', joinPolicy, createdAt: '2026-01-01' },
      },
      { uri: 'at://did:plc:owner/space.webring.ring/broken', cid: 'c', value: { name: '' } },
      siteRecord('did:plc:alice', 'a1', 'https://alice.test', '2026-02-01'),
      siteRecord('did:plc:bob', 'b1', 'https://bob.test', '2026-03-01'),
      { uri: 'at://did:plc:alice/space.webring.site/a3', cid: 'c', value: { url: 'https://alice.test/x' } },
      siteRecord('did:plc:alice', 'a2', 'https://alice.test/other', '2026-04-01', {
        uri: 'at://did:plc:owner/space.webring.ring/gone',
        cid: 'x',
      }),
      {
        uri: 'at://did:plc:owner/space.webring.accept/x1',
        cid: 'c',
        value: { ring: REF, site: { uri: 'at://did:plc:alice/space.webring.site/a1', cid: 'cid-a1' } },
      },
    ],
    backlinks: {
      [RING]: [
        { did: 'did:plc:alice', collection: 'space.webring.site', rkey: 'a1' },
        { did: 'did:plc:bob', collection: 'space.webring.site', rkey: 'b1' },
        { did: 'did:plc:bob', collection: 'space.webring.site', rkey: 'missing' },
      ],
      'https://webring.space': [
        { did: 'did:plc:owner', collection: 'space.webring.ring', rkey: 'r1' },
        { did: 'did:plc:owner', collection: 'space.webring.ring', rkey: 'hidden' },
        { did: 'did:plc:nobody', collection: 'space.webring.ring', rkey: 'x' },
      ],
    },
  })
}

describe('ring', () => {
  it('builds the ring with members, pending sites and handles', async () => {
    const ring = await createRings(network()).ring('owner.test', 'r1')
    expect(ring).toMatchObject({ uri: RING, cid: 'cid-r1', did: OWNER.did, handle: 'owner.test', name: 'Cozy' })
    expect(ring!.members).toEqual([expect.objectContaining({ did: ALICE.did, handle: 'alice.test' })])
    expect(ring!.pending).toEqual([expect.objectContaining({ did: BOB.did, url: 'https://bob.test/' })])
    expect(ring!.pending[0]!.handle).toBeUndefined()
  })

  it('returns nothing for unknown owners, missing rings and broken records', async () => {
    const rings = createRings(network())
    expect(await rings.ring('nobody.test', 'r1')).toBeNull()
    expect(await rings.ring('owner.test', 'nope')).toBeNull()
    expect(await rings.ring('owner.test', 'broken')).toBeNull()
  })

  it('caches rings until fresh data is asked for', async () => {
    const net = network()
    const rings = createRings(net)
    await rings.ring('owner.test', 'r1')
    await rings.ring('owner.test', 'r1')
    const loads = () => net.calls.filter((c) => c === `record ${RING}`).length
    expect(loads()).toBe(1)
    await rings.ring('owner.test', 'r1', true)
    expect(loads()).toBe(2)
  })
})

describe('listRings', () => {
  it('lists the rings that link the directory, newest first', async () => {
    const rings = await createRings(network('open')).listRings()
    expect(rings).toEqual([expect.objectContaining({ uri: RING, name: 'Cozy', memberCount: 2, handle: 'owner.test' })])
  })

  it('carries the icon of each ring', async () => {
    const [ring] = await createRings(network('open')).listRings()
    expect(ring?.icon).toEqual({ cid: CID, mimeType: 'image/png', size: 4 })
    expect(ring?.emblem).toEqual({ name: 'sprite:cat' })
  })

  it('drops a deleted ring on the next load', async () => {
    const net = network('open')
    const rings = createRings(net)
    expect(await rings.listRings()).toHaveLength(1)
    net.backlinks = async () => []
    expect(await rings.listRings()).toEqual([])
  })

  it('keeps ring details between loads until fresh data is asked for', async () => {
    const net = network('open')
    const rings = createRings(net)
    const loads = () => net.calls.filter((c) => c === `record ${RING}`).length
    await rings.listRings()
    await rings.listRings()
    expect(loads()).toBe(1)
    await rings.listRings(true)
    expect(loads()).toBe(2)
  })

  it('skips member handles and the accepts of open rings', async () => {
    const net = network('open')
    await createRings(net).listRings()
    expect(net.calls).not.toContain(`identity ${ALICE.did}`)
    expect(net.calls).not.toContain(`list ${OWNER.did} space.webring.accept`)
  })

  it('counts only accepted sites in approval rings', async () => {
    const [ring] = await createRings(network('approval')).listRings()
    expect(ring?.memberCount).toBe(1)
  })
})

describe('links', () => {
  const SITE = 'at://did:plc:alice/space.webring.site/a1'
  const NEXT = '<a href="https://webring.space/go/owner.test/r1/next">Next</a>'

  function withPage(page?: string) {
    const net = network()
    net.readPage = async (url) => (page === undefined ? null : { html: page, url })
    return net
  }

  it('tells whether a site links to the ring', async () => {
    expect(await createRings(withPage(NEXT)).links('owner.test', 'r1', SITE)).toMatchObject({ status: 'found' })
    expect(await createRings(withPage('<p>hi</p>')).links('owner.test', 'r1', SITE)).toMatchObject({
      status: 'missing',
    })
    expect(await createRings(withPage()).links('owner.test', 'r1', SITE)).toMatchObject({ status: 'unreachable' })
  })

  it('finds links on a webring page of the site', async () => {
    const net = network()
    const pages: Record<string, string> = {
      'https://alice.test/': '<a href="/webrings">Webrings</a><a href="/webring-broken">x</a>',
      'https://alice.test/webrings': NEXT,
    }
    net.readPage = async (url) => {
      if (!(url in pages)) throw new Error('down')
      return { html: pages[url]!, url }
    }
    expect(await createRings(net).links('owner.test', 'r1', SITE)).toMatchObject({ status: 'found' })
    pages['https://alice.test/webrings'] = 'nothing here'
    expect(await createRings(net).links('owner.test', 'r1', SITE)).toMatchObject({ status: 'missing' })
  })

  it('follows relative links from the address the site redirects to', async () => {
    const net = network()
    net.readPage = async (url) => {
      if (url === 'https://alice.test/')
        return { html: '<a href="webrings">x</a>', url: 'https://www.alice.test/blog/' }
      return { html: url === 'https://www.alice.test/blog/webrings' ? NEXT : '', url }
    }
    expect(await createRings(net).links('owner.test', 'r1', SITE)).toEqual({
      status: 'found',
      url: 'https://alice.test/',
    })
  })

  it('checks again only when fresh data is asked for', async () => {
    const net = withPage('<p>hi</p>')
    const rings = createRings(net)
    expect(await rings.links('owner.test', 'r1', SITE)).toMatchObject({ status: 'missing' })
    net.readPage = async (url) => ({ html: NEXT, url })
    expect(await rings.links('owner.test', 'r1', SITE)).toMatchObject({ status: 'missing' })
    expect(await rings.links('owner.test', 'r1', SITE, true)).toMatchObject({ status: 'found' })
  })

  it('opens no page for sites of other rings, unknown rings and hidden accounts', async () => {
    const net = network()
    const rings = createRings(net)
    expect(await rings.links('owner.test', 'r1', 'at://did:plc:alice/space.webring.site/a2')).toBeNull()
    expect(await rings.links('owner.test', 'r1', 'at://did:plc:alice/space.webring.site/none')).toBeNull()
    expect(await rings.links('nobody.test', 'r1', SITE)).toBeNull()
    expect(await createRings(net, parseHidden('did:plc:alice')).links('owner.test', 'r1', SITE)).toBeNull()
    expect(net.calls.filter((call) => call.startsWith('page'))).toEqual([])
  })
})

describe('blob', () => {
  it('reads a blob from the network', async () => {
    const bytes = { bytes: new Uint8Array([1]), type: 'image/png' }
    const net = createFakeNetwork({ blobs: { [`did:plc:owner ${CID}`]: bytes } })
    expect(await createRings(net).blob(OWNER, CID)).toBe(bytes)
    expect(await createRings(net).blob(ALICE, CID)).toBeNull()
  })
})

describe('actor', () => {
  it('lists the rings an account runs and the rings its sites joined', async () => {
    const actor = await createRings(network()).actor('alice.test')
    expect(actor).toMatchObject({ did: ALICE.did, handle: 'alice.test', rings: [] })
    expect(actor!.joined).toEqual(
      expect.arrayContaining([
        {
          site: expect.objectContaining({ url: 'https://alice.test/' }),
          ring: expect.objectContaining({ name: 'Cozy' }),
        },
        { site: expect.objectContaining({ url: 'https://alice.test/other' }), ring: null, gone: true },
      ]),
    )
    const owner = await createRings(network()).actor('owner.test')
    expect(owner!.rings.map((r) => r.name).sort()).toEqual(['Cozy', 'Hidden'])
  })

  it('keeps sites whose ring could not be read', async () => {
    const net = network()
    const getRecord = net.getRecord
    net.getRecord = async (uri) => {
      if (uri.endsWith('/gone')) throw new Error('down')
      return getRecord(uri)
    }
    const actor = await createRings(net).actor('alice.test')
    const other = actor!.joined.find((j) => j.site.url === 'https://alice.test/other')
    expect(other).toEqual({ site: expect.anything(), ring: null })
  })

  it('returns nothing for unknown accounts', async () => {
    expect(await createRings(network()).actor('nobody.test')).toBeNull()
  })
})

describe('hidden rings and accounts', () => {
  it('takes a hidden ring off the directory, its page and profiles', async () => {
    const rings = createRings(network('open'), parseHidden(RING))
    expect(await rings.listRings()).toEqual([])
    expect(await rings.ring('owner.test', 'r1')).toBeNull()
    expect(await rings.ring('owner.test', 'r1', true)).toBeNull()
    expect((await rings.actor('owner.test'))!.rings.map((r) => r.name)).toEqual(['Hidden'])
  })

  it('never reports a hidden ring as gone, so members keep their site records', async () => {
    const actor = await createRings(network('open'), parseHidden(RING)).actor('alice.test')
    const joined = actor!.joined.find((j) => j.site.url === 'https://alice.test/')
    expect(joined).toEqual({ site: expect.anything(), ring: null })
  })

  it('hides the rings, profile and pictures of a hidden account', async () => {
    const net = createFakeNetwork({
      blobs: { [`${OWNER.did} ${CID}`]: { bytes: new Uint8Array([1]), type: 'image/png' } },
    })
    expect(await createRings(net, parseHidden(OWNER.did)).blob(OWNER, CID)).toBeNull()
    const rings = createRings(network('open'), parseHidden(OWNER.did))
    expect(await rings.listRings()).toEqual([])
    expect(await rings.ring('owner.test', 'r1')).toBeNull()
    expect(await rings.actor('owner.test')).toBeNull()
  })

  it('hides the sites of a hidden account in the rings of others', async () => {
    const ring = await createRings(network('open'), parseHidden(BOB.did)).ring('owner.test', 'r1')
    expect(ring!.members.map((m) => m.did)).toEqual([ALICE.did])
  })
})
