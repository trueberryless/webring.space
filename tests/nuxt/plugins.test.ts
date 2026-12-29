import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { _markAuthReady, _setOAuth, loadOAuth, useAuthUser, useHydrated } from '~/composables/useAirspace'
import airspacePlugin from '~/plugins/airspace.client'
import { groupBackend } from '~/utils/group-rings'
import { privateBackend } from '~/utils/private-rings'
import hydratedPlugin from '~/plugins/hydrated.client'
import { createBrowserOAuth, createSession, oauth } from '../support/oauth'
import '../support/reset'

vi.mock('~/utils/group-backend', () => ({ createGroupBackend: vi.fn(async () => ({})) }))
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

describe('sign in client', () => {
  it('stays unloaded for visitors who have never signed in', async () => {
    await run(airspacePlugin)
    expect(createBrowserOAuth).not.toHaveBeenCalled()
    expect(oauth.init).not.toHaveBeenCalled()
  })

  it('loads when the sign in form needs it', async () => {
    _setOAuth(null)
    await run(airspacePlugin)
    expect(await loadOAuth()).toBe(oauth)
    expect(createBrowserOAuth).toHaveBeenCalledOnce()
  })

  it('finishes signing in when the visitor comes back from their PDS', async () => {
    window.history.replaceState(null, '', '/#state=abc&code=xyz')
    oauth.init.mockResolvedValue({ did: 'did:plc:me', session: createSession(), state: 'abc' })
    await run(airspacePlugin)
    await vi.waitFor(() => expect(useConnected().value).toBe(true))
    window.history.replaceState(null, '', '/')
  })
})

describe('with a stored session', () => {
  beforeEach(() => localStorage.setItem('@@atproto/oauth-client-browser(sub)', 'did:plc:me'))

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

  describe('private rings', () => {
    it('enables private rings when the session was granted the private scopes', async () => {
      const { scopes } = await import('~~/shared/atproto/collections')
      const granted = { ...createSession(), getTokenInfo: vi.fn(async () => ({ scope: scopes.join(' ') })) }
      oauth.init.mockResolvedValue({ did: 'did:plc:me', session: granted })
      await run(airspacePlugin)
      await vi.waitFor(() => expect(usePrivateAccess().value).toBe('granted'))
      expect(privateBackend()).not.toBeNull()
    })

    it('enables group rings when the session was granted the group scopes', async () => {
      const { scopes } = await import('~~/shared/atproto/collections')
      const granted = { ...createSession(), getTokenInfo: vi.fn(async () => ({ scope: scopes.join(' ') })) }
      oauth.init.mockResolvedValue({ did: 'did:plc:me', session: granted })
      await run(airspacePlugin)
      await vi.waitFor(() => expect(useGroupAccess().value).toBe('granted'))
      expect(groupBackend()).not.toBeNull()
    })

    it('keeps private rings and uploads when group rings fail', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { createGroupBackend } = await import('~/utils/group-backend')
      vi.mocked(createGroupBackend).mockRejectedValueOnce(new Error('broken'))
      const { scopes } = await import('~~/shared/atproto/collections')
      const granted = { ...createSession(), getTokenInfo: vi.fn(async () => ({ scope: scopes.join(' ') })) }
      oauth.init.mockResolvedValue({ did: 'did:plc:me', session: granted })
      await run(airspacePlugin)
      await vi.waitFor(() => expect(useGroupAccess().value).toBe('missing'))
      await vi.waitFor(() => expect(usePrivateAccess().value).toBe('granted'))
      expect(useUploadAccess().value).toBe('granted')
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
      localStorage.setItem(
        'webring-preferences',
        JSON.stringify({ synced: true, updatedAt: '2030-01-01T00:00:00.000Z' }),
      )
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
})
