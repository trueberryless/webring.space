import type { Backlink, BlobBytes, Identity, Network, RawRecord } from '~~/server/utils/network'

export interface FakeNetworkData {
  identities?: Identity[]
  records?: RawRecord[]
  backlinks?: Record<string, Backlink[]>
  blobs?: Record<string, BlobBytes>
  pages?: Record<string, string>
}

export function createFakeNetwork(data: FakeNetworkData = {}): Network & { calls: string[] } {
  const calls: string[] = []
  const identities = data.identities ?? []
  const records = data.records ?? []

  return {
    calls,
    async resolveIdentity(identifier) {
      calls.push(`identity ${identifier}`)
      return identities.find((i) => i.did === identifier || i.handle === identifier) ?? null
    },
    async describeHost(service) {
      calls.push(`host ${service}`)
      return `did:web:${new URL(service).host}`
    },
    async getBlob(identity, cid) {
      calls.push(`blob ${identity.did} ${cid}`)
      return data.blobs?.[`${identity.did} ${cid}`] ?? null
    },
    async getRecord(uri) {
      calls.push(`record ${uri}`)
      return records.find((r) => r.uri === uri) ?? null
    },
    async readPage(url) {
      calls.push(`page ${url}`)
      const html = data.pages?.[url]
      return html === undefined ? null : { html, url }
    },
    async listRecords(identity, collection) {
      calls.push(`list ${identity.did} ${collection}`)
      return records.filter((r) => r.uri.startsWith(`at://${identity.did}/${collection}/`))
    },
    async backlinks(subject, source) {
      calls.push(`backlinks ${subject} ${source}`)
      return data.backlinks?.[subject] ?? []
    },
  }
}
