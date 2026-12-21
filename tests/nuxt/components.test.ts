import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InstallBanner from '~/components/InstallBanner.vue'
import LegalLinks from '~/components/LegalLinks.vue'
import MemberList from '~/components/MemberList.vue'
import RingList from '~/components/RingList.vue'
import RingWidget from '~/components/RingWidget.vue'
import Developers from '~/pages/developers.vue'
import Explore from '~/pages/index.vue'
import Login from '~/pages/login.vue'
import Settings from '~/pages/settings/index.vue'
import Privacy from '~/pages/privacy.vue'
import Terms from '~/pages/terms.vue'
import Translations from '~/pages/translations/index.vue'
import { switchLocale } from '~/utils/i18n'
import '../support/reset'

const RING = { did: 'did:plc:owner', handle: 'owner.test', name: 'Cozy <sites>', rkey: '3ring' }

describe('ring widget', () => {
  it('links to the previous, random and next site from the member site', async () => {
    const widget = await mountSuspended(RingWidget, { props: { ring: RING, siteUrl: 'https://me.test/' } })
    const code = widget.find('code').text()
    const from = `?from=${encodeURIComponent('https://me.test/')}`
    for (const direction of ['prev', 'random', 'next']) {
      expect(code).toContain(`/go/did:plc:owner/3ring/${direction}${from}`)
    }
    expect(code).toContain('Cozy &lt;sites&gt;')
    expect(widget.find('a[href="/developers"]').exists()).toBe(true)
  })

  it('uses the private links for invite-only rings', async () => {
    const widget = await mountSuspended(RingWidget, {
      props: { ring: { ...RING, joinPolicy: 'invite' }, siteUrl: 'https://me.test/' },
    })
    expect(widget.find('code').text()).toContain('/go/private/did:plc:owner/3ring/random')
  })
})

describe('ring widget in a right-to-left language', () => {
  afterEach(() => switchLocale('en'))

  it('points the arrows the way the links lead and marks the snippet as right to left', async () => {
    await switchLocale('ar')
    const widget = await mountSuspended(RingWidget, { props: { ring: RING, siteUrl: 'https://me.test/' } })
    const code = widget.find('code').text()
    expect(code).toContain('<nav lang="ar" dir="rtl"')
    expect(code).toMatch(/prev\?from=[^"]+">→ /)
    expect(code).toMatch(/ ←<\/a>/)
  })

  it('keeps left to right arrows and only the language in english', async () => {
    const widget = await mountSuspended(RingWidget, { props: { ring: RING, siteUrl: 'https://me.test/' } })
    const code = widget.find('code').text()
    expect(code).toContain('<nav lang="en" aria-label=')
    expect(code).toMatch(/prev\?from=[^"]+">← /)
  })
})

describe('member list', () => {
  it('tells screen readers that site links open a new tab', async () => {
    const list = await mountSuspended(MemberList, {
      props: {
        members: [
          { uri: 'at://x', cid: 'c', did: 'did:plc:a', url: 'https://a.test/', title: 'A', joinedAt: '2026-01-01' },
        ],
      },
    })
    expect(list.find('a[target="_blank"] .sr-only').text()).toBe('(opens in a new tab)')
  })

  it('lets each site title and handle keep its own direction', async () => {
    const list = await mountSuspended(MemberList, {
      props: {
        members: [
          {
            uri: 'at://x',
            cid: 'c',
            did: 'did:plc:a',
            handle: 'a.test',
            url: 'https://a.test/',
            title: 'موقعي',
            joinedAt: '2026-01-01',
          },
        ],
      },
    })
    expect(list.find('a[target="_blank"] [dir="auto"]').text()).toBe('موقعي')
    expect(list.findAll('bdi').map((node) => node.text())).toEqual(['a.test', '@a.test'])
  })
})

describe('developer docs', () => {
  it('documents the random link and the JSON endpoints', async () => {
    const page = await mountSuspended(Developers)
    const text = page.text()
    for (const path of [
      '/go/{owner}/{ring}/random',
      '/api/rings',
      '/api/rings/{owner}/{ring}',
      '/api/actors/{actor}',
    ]) {
      expect(text).toContain(`GET ${path}`)
    }
  })
})

describe('explore page', () => {
  it('shows a skeleton until the rings arrive, then the result', async () => {
    let answer!: (body: unknown) => void
    registerEndpoint('/api/rings', () => new Promise((resolve) => (answer = resolve)))
    const page = await mountSuspended(Explore)
    expect(page.find('ul[aria-hidden="true"]').exists()).toBe(true)
    expect(page.find('.empty-state').exists()).toBe(false)
    await vi.waitFor(() => expect(answer).toBeTypeOf('function'))
    answer({ rings: [] })
    await vi.waitFor(() => expect(page.find('.empty-state').exists()).toBe(true))
  })

  it('does not count zero rings when they fail to load', async () => {
    registerEndpoint('/api/rings', () => {
      throw createError({ statusCode: 502 })
    })
    const page = await mountSuspended(Explore)
    await vi.waitFor(() => expect(page.text()).toContain('Could not load the webrings.'))
    expect(page.find('dl').text()).not.toContain('000')
  })

  it('reads the counts as plain numbers', async () => {
    registerEndpoint('/api/rings', () => ({
      rings: [
        {
          uri: 'at://did:plc:a/space.webring.ring/r',
          did: 'did:plc:a',
          rkey: 'r',
          name: 'A',
          joinPolicy: 'open',
          createdAt: '2026-01-01T00:00:00.000Z',
          memberCount: 4,
        },
      ],
    }))
    const page = await mountSuspended(Explore)
    await vi.waitFor(() => expect(page.find('dd .sr-only').exists()).toBe(true))
    expect(page.findAll('dd .sr-only').map((node) => node.text())).toEqual(['1', '4'])
  })
})

describe('links to other sites', () => {
  it('tell screen readers that they open a new tab', async () => {
    const pages = [
      () => mountSuspended(LegalLinks),
      () => mountSuspended(Developers),
      () => mountSuspended(Privacy),
      () => mountSuspended(Terms),
      () => mountSuspended(Translations),
    ]
    for (const mount of pages) {
      const wrapper = await mount()
      const links = wrapper.findAll('a[target="_blank"]')
      expect(links.length).toBeGreaterThan(0)
      for (const link of links) {
        const name = `${link.text()} ${link.attributes('aria-label') ?? ''}`
        expect(name, link.attributes('href')).toContain('(opens in a new tab)')
      }
    }
  })
})

describe('install banner', () => {
  it('shows the pixel logo', async () => {
    useInstallPrompt().value = Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => undefined,
      userChoice: Promise.resolve({ outcome: 'dismissed' as const }),
    })
    const banner = await mountSuspended(InstallBanner)
    await vi.waitFor(() => expect(banner.find('[role="region"]').exists()).toBe(true))
    expect(banner.find('img').exists()).toBe(false)
    expect(banner.find('svg[shape-rendering="crispEdges"]').exists()).toBe(true)
  })
})

describe('direction icons', () => {
  it('mirror in right-to-left languages', async () => {
    const login = await mountSuspended(Login)
    expect(login.find('.i-pixelarticons\\:arrow-right').classes()).toContain('rtl:-scale-x-100')
    const settings = await mountSuspended(Settings)
    expect(settings.find('.i-pixelarticons\\:arrow-left').classes()).toContain('rtl:-scale-x-100')
  })
})

describe('ring list', () => {
  it('keeps the owner handle in its own direction inside the byline', async () => {
    const ring = {
      uri: 'at://did:plc:a/space.webring.ring/r',
      did: 'did:plc:a',
      rkey: 'r',
      handle: 'owner.test',
      name: 'حلقة',
      joinPolicy: 'open' as const,
      createdAt: '2026-01-01T00:00:00.000Z',
      memberCount: 1,
    }
    const list = await mountSuspended(RingList, { props: { rings: [ring] } })
    expect(list.text()).toContain('\u2068owner.test\u2069')
    expect(list.find('[dir="auto"]').text()).toBe('حلقة')
  })
})
