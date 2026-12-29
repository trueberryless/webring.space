import { describe, expect, it } from 'vitest'
import { hasRingLinks } from '~~/shared/webring/links'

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
