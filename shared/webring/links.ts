export type LinkStatus = 'found' | 'missing' | 'unreachable'

const ENCODED_COLON_RE = /%3A/gi
const ESCAPED_SLASH_RE = /\\u002F|\\\//gi
const RING_LINK_RE = /\/\/webring\.space\/go\/([^/\s"'<>]+)\/([^/\s"'<>]+)\/(?:next|prev|random)\b/gi

export function hasRingLinks(html: string, owners: readonly string[], rkey: string): boolean {
  const text = html.replace(ENCODED_COLON_RE, ':').replace(ESCAPED_SLASH_RE, '/')
  const known = new Set(owners.map((owner) => owner.toLowerCase()))
  return [...text.matchAll(RING_LINK_RE)].some(
    ([, owner, key]) => known.has(owner!.toLowerCase().replace(/^@/, '')) && key === rkey,
  )
}
