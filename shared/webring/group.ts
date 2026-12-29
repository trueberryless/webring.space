import type { PrivateRecord, PrivateRef } from './private'
import type { Member } from './ring'
import { normalizeBlock, normalizeSite, privateMembers } from './ring'

const SPACE_TYPE = 'space.webring.group'
const SPACE_URI_RE = /^at:space\/([^/]+)\/space\.webring\.group\/([^/]+)$/
const SITE_URI_RE = /^at:space\/([^/]+)\/space\.webring\.group\/([^/]+)\/([^/]+)\/space\.webring\.site\/([^/]+)$/

export function groupSpaceUri(ref: PrivateRef): string {
  return `at:space/${ref.authority}/${SPACE_TYPE}/${ref.skey}`
}

export function groupSiteUri(ref: PrivateRef, repo: string, rkey: string): string {
  return `${groupSpaceUri(ref)}/${repo}/space.webring.site/${rkey}`
}

export function parseGroupSpaceUri(uri: string): PrivateRef | null {
  const match = SPACE_URI_RE.exec(uri)
  return match ? { authority: match[1]!, skey: match[2]! } : null
}

export function parseGroupSiteUri(uri: string): GroupSiteRef | null {
  const match = SITE_URI_RE.exec(uri)
  return match ? { authority: match[1]!, repo: match[3]!, rkey: match[4]!, skey: match[2]! } : null
}

export function groupMembers(ref: PrivateRef, records: readonly PrivateRecord[]): Member[] {
  return privateMembers(
    records.flatMap(({ repo, rkey, value: raw }) => {
      const value = normalizeSite(raw, { private: true })
      return value ? [{ cid: '', repo, uri: groupSiteUri(ref, repo, rkey), value }] : []
    }),
  )
}

export function blockedAccounts(ringUri: string, records: readonly { value: unknown }[]): string[] {
  const subjects = records.flatMap(({ value }) => {
    const block = normalizeBlock(value)
    return block?.ring.uri === ringUri ? [block.subject] : []
  })
  return [...new Set(subjects)].sort()
}

interface GroupSiteRef extends PrivateRef {
  repo: string
  rkey: string
}
