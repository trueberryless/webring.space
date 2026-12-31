import { describe, expect, it } from 'vitest'
import { hasRingLinks, webringPages } from '~~/shared/webring/links'

const OWNERS = ['did:plc:owner', 'owner.test']
const has = (html: string) => hasRingLinks(html, OWNERS, 'r1')

describe('hasRingLinks', () => {
  it('finds next, previous and random links by DID or handle', () => {
    expect(has('<a href="https://webring.space/go/did:plc:owner/r1/next?from=x">')).toBe(true)
    expect(has('<a href="https://webring.space/go/did%3Aplc%3Aowner/r1/prev">')).toBe(true)
    expect(has("<a href='//webring.space/go/@Owner.test/r1/random'>")).toBe(true)
  })

  it('finds links inside embedded page data', () => {
    expect(has('{"href":"https:\\/\\/webring.space\\/go\\/did:plc:owner\\/r1\\/next"}')).toBe(true)
    expect(has('"https:\\u002F\\u002Fwebring.space\\u002Fgo\\u002Fowner.test\\u002Fr1\\u002Fnext"')).toBe(true)
  })

  it('ignores links that lead to another host', () => {
    expect(has('<a href="https://unrelated.example/go/owner.test/r1/next">')).toBe(false)
    expect(has('<a href="https://notwebring.space/go/owner.test/r1/next">')).toBe(false)
    expect(has('<a href="/go/owner.test/r1/next">')).toBe(false)
  })

  it('ignores other rings, the ring page and plain text', () => {
    expect(has('<a href="https://webring.space/go/did:plc:owner/r2/next">')).toBe(false)
    expect(has('<a href="https://webring.space/go/did:plc:other/r1/next">')).toBe(false)
    expect(has('<a href="https://webring.space/ring/owner.test/r1">')).toBe(false)
    expect(has('next')).toBe(false)
  })
})

describe('webringPages', () => {
  const pages = (html: string) => webringPages(html, 'https://a.test/')

  it('finds pages of the same site that mention webrings', () => {
    expect(
      pages('<a class="x" href="/webring#top">Links</a> <a href=\'https://www.a.test/friends\'>My webrings</a>'),
    ).toEqual(['https://a.test/webring', 'https://www.a.test/friends'])
  })

  it('ignores other sites, other pages and the page itself', () => {
    const html =
      '<a href="https://b.test/webring">x</a><a href="/about">About</a><a href="#webring">x</a><a href="//">y</a>'
    expect(pages(html)).toEqual([])
  })

  it('reads labels inside other elements but not those of the next link', () => {
    expect(pages('<a href="/links"><svg><path d="M0 0"/></svg> <span>Webrings</span></a>')).toEqual([
      'https://a.test/links',
    ])
    expect(pages('<a href="/about">About</a> <a href="/links"><b>Webrings</b></a>')).toEqual(['https://a.test/links'])
    expect(pages('<a href="/about">About</a> <p>Webrings</p>')).toEqual([])
  })

  it('decodes ampersands in addresses', () => {
    expect(pages('<a href="/webrings?view=all&amp;page=2">x</a>')).toEqual(['https://a.test/webrings?view=all&page=2'])
  })

  it('stops after three pages', () => {
    const html = Array.from({ length: 5 }, (_, i) => `<a href="/webring/${i}">x</a>`).join('')
    expect(pages(html)).toHaveLength(3)
  })
})
