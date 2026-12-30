import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import RingPage from '~/pages/ring/[actor]/[rkey].vue'
import type { Member } from '~~/shared/webring/ring'
import { inSetup } from '../support/nuxt'
import { signIn } from '../support/session'
import '../support/reset'

const RING = { did: 'owner.test', rkey: 'links' }

function site(id: string): Member {
  return {
    uri: `at://did:plc:x/space.webring.site/${id}`,
    cid: 'c',
    did: 'did:plc:x',
    url: `https://${id}.test/`,
    title: id,
    joinedAt: '1',
  }
}

describe('useRingLinks', () => {
  it('checks every site and checks one again on request', async () => {
    const a = site('a')
    const b = site('b')
    let status = 'missing'
    const queries: URLSearchParams[] = []
    registerEndpoint('/api/rings/owner.test/links/links', (event) => {
      queries.push(new URL(event.path, 'https://webring.test').searchParams)
      return { status }
    })
    const links = await inSetup(() =>
      useRingLinks(
        () => RING,
        () => [a, b],
      ),
    )
    await vi.waitFor(() => expect([links.statusOf(a), links.statusOf(b)]).toEqual(['missing', 'missing']))
    expect(queries.map((query) => query.get('site'))).toEqual([a.uri, b.uri])

    status = 'found'
    await links.check(a)
    expect(links.statusOf(a)).toBe('found')
    expect(links.statusOf(b)).toBe('missing')
    expect(links.checking.value).toBe(false)
    expect(queries.at(-1)?.has('fresh')).toBe(true)
  })

  it('asks for fresh data when a site moves to another address', async () => {
    const a = site('a')
    const sites = ref([a])
    const queries: URLSearchParams[] = []
    registerEndpoint('/api/rings/owner.test/moved/links', (event) => {
      queries.push(new URL(event.path, 'https://webring.test').searchParams)
      return { status: queries.length === 1 ? 'found' : 'missing' }
    })
    const links = await inSetup(() =>
      useRingLinks(
        () => ({ ...RING, rkey: 'moved' }),
        () => sites.value,
      ),
    )
    await vi.waitFor(() => expect(links.statusOf(a)).toBe('found'))
    const moved = { ...a, url: 'https://new.test/' }
    sites.value = [moved]
    await vi.waitFor(() => expect(links.statusOf(moved)).toBe('missing'))
    expect(queries.map((query) => query.has('fresh'))).toEqual([false, true])
  })

  it('keeps the result of a manual check when the first check answers later', async () => {
    const a = site('a')
    let answerFirst!: (value: { status: string }) => void
    let answered = false
    registerEndpoint('/api/rings/owner.test/race/links', async (event) => {
      if (new URL(event.path, 'https://webring.test').searchParams.has('fresh')) return { status: 'found' }
      const answer = await new Promise((resolve) => (answerFirst = resolve))
      answered = true
      return answer
    })
    const links = await inSetup(() =>
      useRingLinks(
        () => ({ ...RING, rkey: 'race' }),
        () => [a],
      ),
    )
    await vi.waitFor(() => expect(answerFirst).toBeDefined())
    await links.check(a)
    answerFirst({ status: 'missing' })
    await vi.waitFor(() => expect(answered).toBe(true))
    await new Promise((resolve) => setImmediate(resolve))
    await nextTick()
    expect(links.statusOf(a)).toBe('found')
  })

  it('reports a site as unreachable when the check fails and waits for the ring', async () => {
    const a = site('a')
    const failing = await inSetup(() =>
      useRingLinks(
        () => ({ ...RING, rkey: 'none' }),
        () => [a],
      ),
    )
    await vi.waitFor(() => expect(failing.statusOf(a)).toBe('unreachable'))
    const waiting = await inSetup(() =>
      useRingLinks(
        () => null,
        () => [a],
      ),
    )
    await waiting.check(a)
    expect(waiting.statusOf(a)).toBeUndefined()
  })
})

describe('ring page of a member', () => {
  it('asks for the links until they are on the site', async () => {
    signIn()
    const did = useAuthUser().value!.did
    const mine = { ...site('mine'), did }
    let status = 'missing'
    registerEndpoint('/api/rings/owner.test/page', () => ({
      ...RING,
      uri: 'at://did:plc:owner/space.webring.ring/page',
      cid: 'c',
      did: 'did:plc:owner',
      rkey: 'page',
      name: 'Cozy',
      joinPolicy: 'open',
      createdAt: '1',
      members: [mine, site('other')],
      pending: [],
      blocked: [],
    }))
    const requested: (string | null)[] = []
    registerEndpoint('/api/rings/did:plc:owner/page/links', (event) => {
      requested.push(new URL(event.path, 'https://webring.test').searchParams.get('site'))
      return { status }
    })
    const page = await mountSuspended(RingPage, { route: '/ring/owner.test/page' })
    await vi.waitFor(() => expect(page.text()).toContain('No ring links yet'))
    expect(page.text()).toContain('Last step: put the links on your site')

    status = 'found'
    await page
      .findAll('button')
      .find((button) => button.text() === 'Check my site')!
      .trigger('click')
    await vi.waitFor(() => expect(page.text()).toContain('Ring links found'))
    expect(page.text()).not.toContain('No ring links yet')
    expect(requested).toEqual([mine.uri, mine.uri])
  })
})

describe('ring page of a visitor', () => {
  async function openRing(rkey: string, links: Member['links'][], did = 'did:plc:x') {
    registerEndpoint(`/api/rings/owner.test/${rkey}`, () => ({
      uri: `at://did:plc:owner/space.webring.ring/${rkey}`,
      cid: 'c',
      did: 'did:plc:owner',
      rkey,
      name: `Ring ${rkey}`,
      joinPolicy: 'open',
      createdAt: '1',
      members: links.map((status, i) => ({ ...site(`s${i}`), did, links: status })),
      pending: [],
      blocked: [],
    }))
    const page = await mountSuspended(RingPage, { route: `/ring/owner.test/${rkey}` })
    await vi.waitFor(() => expect(page.text()).toContain(`Ring ${rkey}`))
    return page
  }

  it('marks the sites that the ring links skip', async () => {
    const page = await openRing('mixed', ['found', 'missing', 'unreachable', undefined])
    const badges = page
      .findAll('li')
      .map((item) => /No ring links yet|Site could not be checked/.exec(item.text())?.[0])
    expect(badges).toEqual([undefined, 'No ring links yet', 'Site could not be checked', undefined])
    expect(page.text()).toContain("The ring links skip sites that don't have them.")
    expect(page.text()).toContain('Visit a random site')
  })

  it('offers no random site when none has the links', async () => {
    const page = await openRing('unlinked', ['missing'])
    expect(page.text()).not.toContain('Visit a random site')
  })

  it('says nothing about links before the sites were checked', async () => {
    const page = await openRing('unchecked', [undefined])
    expect(page.text()).not.toContain('skip sites')
    expect(page.text()).not.toContain('Visit a random site')
  })

  it('does not call a site skipped while the ring still leads to it', async () => {
    signIn()
    registerEndpoint('/api/rings/did:plc:owner/grace/links', () => ({ status: 'missing' }))
    const page = await openRing('grace', ['found'], useAuthUser().value!.did)
    await vi.waitFor(() => expect(page.text()).toContain('No ring links yet'))
    expect(page.text()).not.toContain('The ring links skip sites')
    expect(page.text()).toContain('Visit a random site')
  })
})
