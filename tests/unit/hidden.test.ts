import { describe, expect, it, vi } from 'vitest'
import { parseHidden } from '~~/server/utils/hidden'

const DID = 'did:plc:spam'

describe('parseHidden', () => {
  it('hides nothing by default', () => {
    expect(parseHidden('').ring(DID, 'r1')).toBe(false)
  })

  it.each([
    `at://${DID}/space.webring.ring/r1`,
    `https://webring.space/ring/${DID}/r1`,
    `https://webring.space/ring/${DID}/r1/`,
    `${DID}/r1`,
  ])('hides only the ring in %s', (entry) => {
    const hidden = parseHidden(entry)
    expect(hidden.ring(DID, 'r1')).toBe(true)
    expect(hidden.ring(DID, 'r2')).toBe(false)
    expect(hidden.account(DID)).toBe(false)
  })

  it('hides every ring of an account', () => {
    const hidden = parseHidden(`did:web:other.test, ${DID}\n`)
    expect(hidden.account(DID)).toBe(true)
    expect(hidden.account('did:web:other.test')).toBe(true)
    expect(hidden.ring(DID, 'anything')).toBe(true)
    expect(hidden.ring('did:plc:spammer', 'r1')).toBe(false)
  })

  it('warns about entries without a DID', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(parseHidden(`spam.test ${DID}`).account(DID)).toBe(true)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('spam.test'))
    warn.mockRestore()
  })
})
