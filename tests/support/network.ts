import type { Backlink, Identity, Network, RawRecord } from '~~/server/utils/network'

export interface FakeNetworkData {
  identities?: Identity[]
  records?: RawRecord[]
  backlinks?: Record<string, Backlink[]>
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
    async getRecord(uri) {
      calls.push(`record ${uri}`)
      return records.find((r) => r.uri === uri) ?? null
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
