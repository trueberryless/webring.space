import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { _markAuthReady, useAuthUser, useHydrated } from '~/composables/useAirspace'
import airspacePlugin from '~/plugins/airspace.client'
import { privateBackend } from '~/utils/private-rings'
import hydratedPlugin from '~/plugins/hydrated.client'
import pwaUpdatePlugin from '~/plugins/pwa-update.client'
import { stubNavigator } from '../support/navigator'
import { createBrowserOAuth, createSession, oauth } from '../support/oauth'
import '../support/reset'

vi.mock('~/utils/private-backend', () => ({ createPrivateBackend: vi.fn(async () => ({})) }))

vi.mock('airspace', async (importOriginal) => {
  const support = await import('../support/airspace')
  return { ...(await importOriginal<typeof import('airspace')>()), createAirspace: () => support.createFakeAirspace() }
})

function run(plugin: unknown) {
  const app = useNuxtApp()
  const definition = plugin as { setup?: (a: unknown) => unknown } | ((a: unknown) => unknown)
  return app.runWithContext(() => (typeof definition === 'function' ? definition(app) : definition.setup!(app)))
}

beforeEach(() => {
  oauth.init.mockReset().mockResolvedValue(null)
  oauth.client.restore.mockReset().mockImplementation(async (did: string) => createSession(did))
  oauth.client.readCallbackParams.mockReset().mockReturnValue(null)
  oauth.signIn.mockClear()
  createBrowserOAuth.mockClear()
  _markAuthReady()
})

afterEach(() => vi.useRealTimers())

describe('hydrated plugin', () => {
  it('marks the app hydrated at once when it is not hydrating', () => {
    const state = useHydrated()
    state.value = false
    const plugin = hydratedPlugin as unknown as { setup: (a: unknown) => void }
    plugin.setup({ isHydrating: false })
    expect(state.value).toBe(true)
  })

  it('waits for the first suspense to resolve while hydrating', () => {
    const state = useHydrated()
    state.value = false
    let resolve = () => {}
    const plugin = hydratedPlugin as unknown as { setup: (a: unknown) => void }
    plugin.setup({ isHydrating: true, hooks: { hookOnce: (_: string, cb: () => void) => (resolve = cb) } })
    expect(state.value).toBe(false)
    resolve()
    expect(state.value).toBe(true)
  })
})

describe('pwa update plugin', () => {
  function stubServiceWorker(registration: EventTarget, controller: unknown = {}) {
    const container = Object.assign(new EventTarget(), {
      controller,
      ready: Promise.resolve(registration),
      getRegistration: async () => registration,
    })
    stubNavigator({ onLine: true, serviceWorker: container })
    return container
  }

  function createRegistration(waiting: unknown = null) {
    return Object.assign(new EventTarget(), {
      waiting,
      installing: null as unknown,
      update: vi.fn(async () => undefined),
    })
  }

  function offer() {
    return useToast().toasts.value.find((t) => t.id === 'pwa-update')
  }

  async function start() {
    const app = useNuxtApp()
    await run(pwaUpdatePlugin)
    await app.callHook('app:mounted', app.vueApp)
  }

  it('checks for a new service worker when the app returns to the foreground, goes online or on a timer', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    const registration = createRegistration()
    stubServiceWorker(registration)
    await run(pwaUpdatePlugin)

    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalledTimes(1))

    window.dispatchEvent(new Event('online'))
    await new Promise((r) => setTimeout(r, 20))
    expect(registration.update).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(31 * 60 * 1000)
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalledTimes(2))
  })

  it('skips the check while offline', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    const registration = createRegistration()
    stubServiceWorker(registration)
    stubNavigator({ onLine: false })
    await run(pwaUpdatePlugin)
    await vi.advanceTimersByTimeAsync(31 * 60 * 1000)
    expect(registration.update).not.toHaveBeenCalled()
  })

  it('offers the update that was already waiting at start up', async () => {
    stubServiceWorker(createRegistration({ postMessage: vi.fn() }))
    await start()
    await vi.waitFor(() => expect(offer()).toBeDefined())
    expect(offer()!.duration).toBe(0)
  })

  it('offers an update once the new service worker has installed', async () => {
    const registration = createRegistration()
    stubServiceWorker(registration)
    await start()
    await new Promise((r) => setTimeout(r, 0))
    const worker = Object.assign(new EventTarget(), { state: 'installing' })
    registration.installing = worker
    registration.dispatchEvent(new Event('updatefound'))
    expect(offer()).toBeUndefined()
    worker.state = 'installed'
    worker.dispatchEvent(new Event('statechange'))
    await vi.waitFor(() => expect(offer()).toBeDefined())
  })

  it('does not offer the first install as an update', async () => {
    const registration = createRegistration()
    stubServiceWorker(registration, null)
    await start()
    await new Promise((r) => setTimeout(r, 0))
    const worker = Object.assign(new EventTarget(), { state: 'installed' })
    registration.installing = worker
    registration.dispatchEvent(new Event('updatefound'))
    worker.dispatchEvent(new Event('statechange'))
    await new Promise((r) => setTimeout(r, 20))
    expect(offer()).toBeUndefined()
  })

  it('activates the waiting worker, shows progress and reloads once it takes over', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const waiting = { postMessage: vi.fn() }
    const container = stubServiceWorker(createRegistration(waiting))
    await start()
    await vi.waitFor(() => expect(offer()).toBeDefined())

    ;(offer()!.actions![0]!.onClick as () => void)()
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' }, [])
    await vi.waitFor(() => expect(useToast().toasts.value.some((t) => t.id === 'pwa-updating')).toBe(true))
    expect(reload).not.toHaveBeenCalled()

    container.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads anyway when the new worker never takes over', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    stubServiceWorker(createRegistration({ postMessage: vi.fn() }))
    await start()
    await vi.waitFor(() => expect(offer()).toBeDefined())
    ;(offer()!.actions![0]!.onClick as () => void)()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(reload).toHaveBeenCalledTimes(1)
  })
})

describe('private rings', () => {
  it('enables private rings when the session was granted the private scopes', async () => {
    const { scopes } = await import('~~/shared/atproto/collections')
    const granted = { ...createSession(), getTokenInfo: vi.fn(async () => ({ scope: scopes.join(' ') })) }
    oauth.init.mockResolvedValue({ did: 'did:plc:me', session: granted })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(usePrivateAccess().value).toBe('granted'))
    expect(privateBackend()).not.toBeNull()
  })

  it('knows whether the session may upload ring pictures', async () => {
    const granted = { ...createSession(), getTokenInfo: vi.fn(async () => ({ scope: 'atproto blob:image/*' })) }
    oauth.init.mockResolvedValue({ did: 'did:plc:me', session: granted })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(useUploadAccess().value).toBe('granted'))
  })

  it('signs in again with every scope to allow uploads, without asking for private rings', async () => {
    oauth.init.mockResolvedValue({ did: 'did:plc:me', session: createSession() })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(useUploadAccess().value).toBe('missing'))
    useAuthUser().value = { did: 'did:plc:me', handle: 'me.test' }
    await requestUploadAccess()
    const { scopes } = await import('~~/shared/atproto/collections')
    expect(oauth.signIn).toHaveBeenCalledWith('me.test', { scopes })
    expect(sessionStorage.getItem('webring-signin-private')).toBeNull()
  })

  it('asks for permission when the scopes are missing or the check fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    oauth.init.mockResolvedValue({
      did: 'did:plc:me',
      session: { ...createSession(), getTokenInfo: vi.fn(async () => Promise.reject(new Error('offline'))) },
    })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(usePrivateAccess().value).toBe('missing'))
    expect(useUploadAccess().value).toBe('missing')
    expect(privateBackend()).toBeNull()
  })

  it('signs in again with every scope to allow private rings', async () => {
    oauth.init.mockResolvedValue({ did: 'did:plc:me', session: createSession() })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(usePrivateAccess().value).toBe('missing'))
    useAuthUser().value = { did: 'did:plc:me', handle: 'me.test' }
    await requestPrivateAccess()
    const { scopes } = await import('~~/shared/atproto/collections')
    expect(oauth.signIn).toHaveBeenCalledWith('me.test', { scopes })
    expect(sessionStorage.getItem('webring-signin-redirect')).toBe('/')
    expect(sessionStorage.getItem('webring-signin-private')).toBe('1')
  })

  it('keeps the session and explains it when the private access request fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    useAuthUser().value = { did: 'did:plc:me', handle: 'me.test' }
    sessionStorage.setItem('webring-signin-private', '1')
    sessionStorage.setItem('webring-signin-handle', 'me.test')
    sessionStorage.setItem('webring-signin-redirect', '/me')
    oauth.client.readCallbackParams.mockReturnValue(new URLSearchParams('error=invalid_scope'))
    oauth.init.mockRejectedValue(new Error('Could not retrieve space declaration'))
    await run(airspacePlugin)
    await vi.waitFor(() => expect(useConnected().value).toBe(true))
    expect(oauth.signIn).not.toHaveBeenCalled()
    expect(oauth.client.restore).toHaveBeenCalledWith('did:plc:me', false)
    await vi.waitFor(() =>
      expect(useToast().toasts.value.find((t) => t.id === 'private-access')).toMatchObject({ color: 'warning' }),
    )
    expect(sessionStorage.getItem('webring-signin-private')).toBeNull()
    await vi.waitFor(() => expect(useRouter().currentRoute.value.fullPath).toBe('/me'))
  })
})

describe('account switch', () => {
  it('forgets the accent and the synced settings of the previous account', async () => {
    localStorage.setItem('webring-last-did', 'did:plc:other')
    localStorage.setItem('webring-accent', '#ffffff')
    localStorage.setItem('webring-preferences', JSON.stringify({ synced: true, updatedAt: '2030-01-01T00:00:00.000Z' }))
    oauth.init.mockResolvedValue({ did: 'did:plc:me', session: createSession() })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(localStorage.getItem('webring-last-did')).toBe('did:plc:me'))
    expect(localStorage.getItem('webring-accent')).toBeNull()
    expect(JSON.parse(localStorage.getItem('webring-preferences')!)).toEqual({ synced: false })
  })

  it('fills in the handle once the identity is resolved', async () => {
    oauth.init.mockResolvedValue({ did: 'did:plc:me', session: createSession() })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(useAuthUser().value).toEqual({ did: 'did:plc:me', handle: 'me.test' }))
  })
})
