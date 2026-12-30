export type LinkStatus = 'found' | 'missing' | 'unreachable'

const ENCODED_COLON_RE = /%3A/gi
const ESCAPED_SLASH_RE = /\\u002F|\\\//gi
const RING_LINK_RE = /\/\/webring\.space\/go\/([^/\s"'<>]+)\/([^/\s"'<>]+)\/(?:next|prev|random)\b/gi
const AMPERSAND_RE = /&(?:amp|#38|#x26);/gi
const ANCHOR_RE = /<a\s([^<>]{1,2000})>((?:(?!<\/?a[\s>]).){0,1000})/gis
const HREF_RE = /\bhref\s*=\s*["']?([^"'\s]+)/i
const WWW_RE = /^www\./
const WEBRING_RE = /web-?ring/i
const MAX_WEBRING_PAGES = 3

export function hasRingLinks(html: string, owners: readonly string[], rkey: string): boolean {
  const text = html.replace(ENCODED_COLON_RE, ':').replace(ESCAPED_SLASH_RE, '/')
  const known = new Set(owners.map((owner) => owner.toLowerCase()))
  return [...text.matchAll(RING_LINK_RE)].some(
    ([, owner, key]) => known.has(owner!.toLowerCase().replace(/^@/, '')) && key === rkey,
  )
}

export function webringPages(html: string, address: string): string[] {
  const pages = new Set<string>()
  const home = new URL(address)
  for (const [, attributes, label] of html.matchAll(ANCHOR_RE)) {
    const href = HREF_RE.exec(attributes!)?.[1]?.replace(AMPERSAND_RE, '&')
    if (!href || !URL.canParse(href, address)) continue
    const url = new URL(href, address)
    url.hash = ''
    if (url.host.replace(WWW_RE, '') !== home.host.replace(WWW_RE, '') || url.pathname === home.pathname) continue
    if (WEBRING_RE.test(url.pathname) || WEBRING_RE.test(label!)) pages.add(url.href)
    if (pages.size === MAX_WEBRING_PAGES) break
  }
  return [...pages]
}
