import { describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  onlineAirspace,
  rememberedIdentity,
  rememberGroup,
  rememberIdentity,
  requireAirspace,
  signOut,
  useAirspace,
  useHydrated,
  useIsLoggedIn,
  loadOAuth,
  _setOAuth,
  _setOAuthLoader,
} from '~/composables/useAirspace'
import { oauth } from '../support/oauth'
import { signIn } from '../support/session'
import '../support/reset'

describe('identity memory', () => {
  it('remembers and forgets the identity', () => {
    expect(rememberedIdentity()).toBeNull()
    rememberIdentity({ did: 'did:plc:me', handle: 'me.test' })
    expect(rememberedIdentity()).toEqual({ did: 'did:plc:me', handle: 'me.test' })
    localStorage.setItem('webring-identity', JSON.stringify({ did: 'did:plc:x' }))
    expect(rememberedIdentity()).toEqual({ did: 'did:plc:x', handle: null })
    localStorage.setItem('webring-identity', '{}')
    expect(rememberedIdentity()).toBeNull()
    localStorage.setItem('webring-identity', 'nope')
    expect(rememberedIdentity()).toBeNull()
    rememberIdentity(null)
    expect(localStorage.getItem('webring-identity')).toBeNull()
  })

  it('survives unavailable storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => rememberIdentity({ did: 'did:plc:me', handle: null })).not.toThrow()
  })
})

describe('airspace access', () => {
  it('exposes the client and the logged in flag after hydration', () => {
    expect(useAirspace()).toBeNull()
    expect(onlineAirspace()).toBeNull()
    expect(() => requireAirspace()).toThrow('not authenticated')
    const loggedIn = useIsLoggedIn()
    expect(loggedIn.value).toBe(false)
    useHydrated().value = true
    signIn()
    expect(loggedIn.value).toBe(true)
    expect(requireAirspace()).toBe(useAirspace())
    expect(onlineAirspace()).not.toBeNull()
  })

  it('does not use the client while offline', () => {
    signIn()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(onlineAirspace()).toBeNull()
  })
})

describe('signOut', () => {
  it('goes on when the server of a group does not answer', async () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    vi.stubGlobal('location', { href: '/me' })
    signIn()
    _setOAuth(oauth as never)
    rememberGroup('did:plc:group')
    oauth.revoke.mockClear().mockImplementationOnce(() => new Promise(() => {}))
    const signingOut = signOut()
    await vi.advanceTimersByTimeAsync(3000)
    await signingOut
    expect(oauth.client.sessionGetter.delStored).toHaveBeenCalledWith('did:plc:group')
    expect(oauth.revoke).toHaveBeenLastCalledWith('did:plc:me')
    expect(rememberedIdentity()).toBeNull()
  })

  it('revokes the session and forgets the identity', async () => {
    signIn()
    _setOAuth(oauth as never)
    rememberIdentity({ did: 'did:plc:me', handle: 'me.test' })
    await signOut()
    expect(oauth.revoke).toHaveBeenCalledWith('did:plc:me')
    expect(rememberedIdentity()).toBeNull()
    expect(await loadOAuth()).toBe(oauth)
    _setOAuth(null)
  })

  it('still signs out when revoking fails or there is no client', async () => {
    signIn()
    _setOAuth(oauth as never)
    oauth.revoke.mockRejectedValueOnce(new Error('offline'))
    rememberIdentity({ did: 'did:plc:me', handle: 'me.test' })
    await signOut()
    expect(rememberedIdentity()).toBeNull()
    _setOAuth(null)
    await signOut()
  })
})

describe('loadOAuth', () => {
  it('creates the sign in client only when it is first needed', async () => {
    const loader = vi.fn(async () => oauth as never)
    _setOAuth(null)
    _setOAuthLoader(loader)
    expect(loader).not.toHaveBeenCalled()
    expect(await loadOAuth()).toBe(oauth)
    expect(loader).toHaveBeenCalledOnce()
    _setOAuthLoader(async () => null)
  })
})
