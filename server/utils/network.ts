const CONSTELLATION = 'https://constellation.microcosm.blue'
const SLINGSHOT = 'https://slingshot.microcosm.blue'
const USER_AGENT = 'webring.space (https://webring.space)'
const TIMEOUT_MS = 8000
const PAGE_LIMIT = 100
const MAX_PAGES = 20

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

export interface Identity {
  did: string
  handle?: string
  pds: string
}

export interface RawRecord {
  uri: string
  cid: string
  value: unknown
}

export interface Backlink {
  did: string
  collection: string
  rkey: string
}

export function createNetwork(fetcher: Fetcher = fetch) {
  async function json<T>(url: URL): Promise<T | null> {
    const res = await fetcher(url.href, {
      headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.status === 400 || res.status === 404) return null
    if (!res.ok) throw new Error(`${url.pathname} failed with ${res.status}`)
    return (await res.json()) as T
  }

  async function resolveIdentity(identifier: string): Promise<Identity | null> {
    const url = new URL('/xrpc/com.bad-example.identity.resolveMiniDoc', SLINGSHOT)
    url.searchParams.set('identifier', identifier)
    const doc = await json<{ did?: string; handle?: string; pds?: string }>(url)
    if (!doc?.did || !doc.pds) return null
    const handle = doc.handle && doc.handle !== 'handle.invalid' ? doc.handle : undefined
    return { did: doc.did, pds: doc.pds, ...(handle ? { handle } : {}) }
  }

  async function getRecord(uri: string): Promise<RawRecord | null> {
    const [did, collection, rkey] = uri.replace(/^at:\/\//, '').split('/')
    if (!did || !collection || !rkey) return null
    const url = new URL('/xrpc/com.atproto.repo.getRecord', SLINGSHOT)
    url.searchParams.set('repo', did)
    url.searchParams.set('collection', collection)
    url.searchParams.set('rkey', rkey)
    const body = await json<RawRecord>(url)
    return body?.uri && body.cid ? { uri: body.uri, cid: body.cid, value: body.value } : null
  }

  async function listRecords(identity: Identity, collection: string): Promise<RawRecord[]> {
    const records: RawRecord[] = []
    let cursor: string | undefined
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL('/xrpc/com.atproto.repo.listRecords', identity.pds)
      url.searchParams.set('repo', identity.did)
      url.searchParams.set('collection', collection)
      url.searchParams.set('limit', String(PAGE_LIMIT))
      if (cursor) url.searchParams.set('cursor', cursor)
      const body = await json<{ records?: RawRecord[]; cursor?: string }>(url)
      const batch = body?.records ?? []
      records.push(...batch)
      cursor = batch.length ? body?.cursor : undefined
      if (!cursor) break
    }
    return records
  }

  async function backlinks(subject: string, source: string): Promise<Backlink[]> {
    const links: Backlink[] = []
    let cursor: string | undefined
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL('/xrpc/blue.microcosm.links.getBacklinks', CONSTELLATION)
      url.searchParams.set('subject', subject)
      url.searchParams.set('source', source)
      url.searchParams.set('limit', String(PAGE_LIMIT))
      if (cursor) url.searchParams.set('cursor', cursor)
      const body = await json<{ records?: Backlink[]; cursor?: string | null }>(url)
      links.push(...(body?.records ?? []))
      cursor = body?.cursor ?? undefined
      if (!cursor) break
    }
    return links
  }

  return { backlinks, getRecord, listRecords, resolveIdentity }
}

export type Network = ReturnType<typeof createNetwork>
