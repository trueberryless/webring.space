import { createPublicFetch } from './public-fetch'

const CONSTELLATION = 'https://constellation.microcosm.blue'
const SLINGSHOT = 'https://slingshot.microcosm.blue'
const USER_AGENT = 'webring.space (https://webring.space)'
const TIMEOUT_MS = 8000
const PAGE_LIMIT = 100
const MAX_PAGES = 20
const BLOB_MAX_BYTES = 1_000_000
const PAGE_MAX_BYTES = 3_000_000
const MAX_REDIRECTS = 5
const PRIVATE_HOST_RE = /^(localhost|.*\.local|.*\.internal|\[.*\]|\d+\.\d+\.\d+\.\d+)$/i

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

export interface BlobBytes {
  bytes: Uint8Array
  type: string
}

export interface Page {
  html: string
  url: string
}

export interface Backlink {
  did: string
  collection: string
  rkey: string
}

export function createNetwork(fetcher: Fetcher = fetch, publicFetcher: Fetcher = createPublicFetch()) {
  async function json<T>(url: URL, send = fetcher): Promise<T | null> {
    const res = await send(url.href, {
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

  async function describeHost(service: string): Promise<string | null> {
    if (!isPublicService(service)) return null
    const body = await json<{ did?: string }>(
      new URL('/xrpc/com.atproto.server.describeServer', service),
      publicFetcher,
    )
    return body?.did ?? null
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
    if (!isPublicService(identity.pds)) return []
    const records: RawRecord[] = []
    let cursor: string | undefined
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL('/xrpc/com.atproto.repo.listRecords', identity.pds)
      url.searchParams.set('repo', identity.did)
      url.searchParams.set('collection', collection)
      url.searchParams.set('limit', String(PAGE_LIMIT))
      if (cursor) url.searchParams.set('cursor', cursor)
      const body = await json<{ records?: RawRecord[]; cursor?: string }>(url, publicFetcher)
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

  async function getBlob(identity: Identity, cid: string): Promise<BlobBytes | null> {
    if (!isPublicService(identity.pds)) return null
    const url = new URL('/xrpc/com.atproto.sync.getBlob', identity.pds)
    url.searchParams.set('did', identity.did)
    url.searchParams.set('cid', cid)
    const res = await publicFetcher(url.href, {
      headers: { 'user-agent': USER_AGENT },
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.status === 400 || res.status === 404) return null
    if (!res.ok) throw new Error(`${url.pathname} failed with ${res.status}`)
    if (Number(res.headers.get('content-length') ?? 0) > BLOB_MAX_BYTES) return null
    const bytes = new Uint8Array(await res.arrayBuffer())
    if (bytes.byteLength > BLOB_MAX_BYTES) return null
    return { bytes, type: res.headers.get('content-type') ?? '' }
  }

  async function readPage(address: string): Promise<Page | null> {
    const signal = AbortSignal.timeout(TIMEOUT_MS)
    let url = address
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!isPublicPage(url)) return null
      const res = await publicFetcher(url, {
        headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
        redirect: 'manual',
        signal,
      })
      const location = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel()
        url = new URL(location, url).href
        continue
      }
      const html = res.ok ? await readText(res, PAGE_MAX_BYTES) : null
      return html === null ? null : { html, url }
    }
    return null
  }

  return { backlinks, describeHost, getBlob, getRecord, listRecords, readPage, resolveIdentity }
}

export type Network = ReturnType<typeof createNetwork>

export function isPublicService(service: string): boolean {
  return isPublicPage(service) && new URL(service).protocol === 'https:'
}

function isPublicPage(address: string): boolean {
  try {
    const url = new URL(address)
    const host = url.hostname.replace(/\.$/, '')
    return /^https?:$/.test(url.protocol) && !url.username && !url.password && !PRIVATE_HOST_RE.test(host)
  } catch {
    return false
  }
}

async function readText(res: Response, maxBytes: number): Promise<string | null> {
  const reader = res.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  while (size <= maxBytes) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    text += decoder.decode(value, { stream: true })
  }
  await reader.cancel()
  return null
}
