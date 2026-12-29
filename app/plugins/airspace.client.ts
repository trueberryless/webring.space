import type { OAuthSession } from '@atproto/oauth-client-browser'
import type { BrowserOAuth } from 'airspace/oauth/browser'
import { _clearGroupAccounts, _setGroupBackend } from '~/utils/group-rings'
import { _setPrivateBackend } from '~/utils/private-rings'
import { ICON_TYPES } from '~~/shared/webring/icon'

const RECONNECT_MS = 30 * 1000
const OAUTH_SESSION_KEY = '@@atproto/oauth-client-browser(sub)'

export default defineNuxtPlugin((nuxtApp) => {
  const authUser = useAuthUser()
  const router = useRouter()
  const connected = useConnected()
  const online = useOnline()
  const toast = useToast()
  const privateAccess = usePrivateAccess()
  const uploadAccess = useUploadAccess()
  const groupAccess = useGroupAccess()
  const connectedGroups = useConnectedGroups()
  const origin = window.location.origin
  const remembered = rememberedIdentity()
  let oauth: BrowserOAuth | null = null
  let creating: Promise<BrowserOAuth> | null = null
  let connecting: Promise<void> | null = null
  let retryTimer: ReturnType<typeof setTimeout> | undefined

  if (remembered) authUser.value = remembered

  watch(authUser, (user) => {
    if (user) rememberIdentity(user)
  })

  function scheduleReconnect(delay = RECONNECT_MS) {
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => void reconnect(), delay)
  }

  function reconnect(): Promise<void> {
    if (connected.value || !authUser.value || !online.value) return Promise.resolve()
    connecting ??= connect().finally(() => (connecting = null))
    return connecting
  }

  function createClient(): Promise<BrowserOAuth> {
    creating ??= Promise.all([import('airspace/oauth/browser'), import('~~/shared/atproto/oauth')])
      .then(([{ createBrowserOAuth }, { clientMetadataOptions }]) =>
        createBrowserOAuth({ ...clientMetadataOptions(origin), allowHttp: origin.startsWith('http://') }),
      )
      .then((client) => {
        oauth = client
        _setOAuth(client)
        return client
      })
      .finally(() => (creating = null))
    return creating
  }

  _setOAuthLoader(async () => {
    try {
      return oauth ?? (await createClient())
    } catch (err) {
      console.error('[webring] OAuth client init failed', err)
      return null
    }
  })

  async function restore(client: BrowserOAuth, fromCallback: boolean) {
    const did = authUser.value?.did
    if (did && !fromCallback) return restoreSession(client, did)
    const askedForPrivate = safeGet(SIGNIN_PRIVATE_KEY)
    safeRemove(SIGNIN_PRIVATE_KEY)
    try {
      return await client.init({ refresh: false })
    } catch (err) {
      if (!did || !askedForPrivate) throw err
      console.error('[webring] private access was not granted', err)
      safeRemove(SIGNIN_HANDLE_KEY)
      safeRemove(SIGNIN_RETRY_KEY)
      history.replaceState(null, '', window.location.pathname)
      const t = nuxtApp.vueApp.config.globalProperties.$t as (key: string) => string
      toast.add({
        id: 'private-access',
        title: t('private.accessFailed'),
        icon: 'i-pixelarticons-lock',
        color: 'warning',
      })
      return { ...(await restoreSession(client, did)), state: 'private' }
    }
  }

  async function restoreSession(client: BrowserOAuth, did: string) {
    const session = await client.client.restore(did, false)
    return { did: session.did, session, state: null as string | null }
  }

  async function connect(): Promise<void> {
    try {
      oauth ??= await createClient()
    } catch (err) {
      console.error('[webring] OAuth client init failed', err)
      if (authUser.value) scheduleReconnect()
      return
    }

    const fromCallback = Boolean(oauth.client.readCallbackParams())
    try {
      const result = await restore(oauth, fromCallback)
      if (!result) {
        endSession()
        return
      }
      clearIfAccountChanged(result.did)

      const [{ createAirspace }, { collections, spaces }] = await Promise.all([
        import('airspace'),
        import('~~/shared/atproto/collections'),
      ])
      const airspace = createAirspace({ identity: result.did, collections, spaces, session: result.session })
      _setAirspace(airspace)
      const handle = authUser.value?.did === result.did ? authUser.value.handle : null
      authUser.value = { did: result.did, handle }
      connected.value = true
      safeRemove(SIGNIN_HANDLE_KEY)
      safeRemove(SIGNIN_RETRY_KEY)
      if (result.state && window.location.hash) {
        history.replaceState(null, '', window.location.pathname + window.location.search)
      }
      const redirect = safeGet(SIGNIN_REDIRECT_KEY)
      safeRemove(SIGNIN_REDIRECT_KEY)
      if (result.state && redirect) void router.replace(redirect)
      void verifySession(result.session)
      void enablePrivateRings(result.session)
      void enableGroupRings(result.session)
      void airspace
        .identity()
        .then((id) => {
          if (authUser.value?.did === id.did) authUser.value = { did: id.did, handle: id.handle ?? null }
        })
        .catch(() => undefined)
    } catch (err) {
      const message = String((err as Error)?.message ?? err)
      const handle = safeGet(SIGNIN_HANDLE_KEY)
      const alreadyRetried = safeGet(SIGNIN_RETRY_KEY)
      const isScopeError = /scope|space declaration|retrieve space/i.test(message)
      const step = Number(alreadyRetried ?? 0)
      const { FALLBACK_SCOPES } = await import('~~/shared/atproto/oauth')
      if (handle && step < FALLBACK_SCOPES.length && isScopeError) {
        safeSet(SIGNIN_RETRY_KEY, String(step + 1))
        try {
          await oauth.signIn(handle, { scopes: FALLBACK_SCOPES[step] })
          return
        } catch (retryErr) {
          console.error('[webring] scope-fallback sign-in failed', retryErr)
        }
      }
      safeRemove(SIGNIN_HANDLE_KEY)
      safeRemove(SIGNIN_RETRY_KEY)
      if (await isSessionLost(err)) {
        endSession()
        return
      }
      console.error('[webring] OAuth init failed', err)
      if (authUser.value) scheduleReconnect()
    }
  }

  async function enablePrivateRings(session: OAuthSession) {
    try {
      const [info, { hasBlobScopes, hasPrivateScopes }] = await Promise.all([
        session.getTokenInfo(),
        import('~~/shared/atproto/collections'),
      ])
      uploadAccess.value = hasBlobScopes(info.scope, ICON_TYPES) ? 'granted' : 'missing'
      privateAccess.value = hasPrivateScopes(info.scope) ? 'granted' : 'missing'
      if (privateAccess.value === 'granted') {
        const { createPrivateBackend } = await import('~/utils/private-backend')
        _setPrivateBackend(await createPrivateBackend(session as never))
      }
    } catch (err) {
      console.error('[webring] could not enable private rings', err)
      privateAccess.value = 'missing'
      uploadAccess.value = 'missing'
    }
  }

  async function enableGroupRings(session: OAuthSession) {
    try {
      const [info, { hasGroupScopes }] = await Promise.all([
        session.getTokenInfo(),
        import('~~/shared/atproto/collections'),
      ])
      if (hasGroupScopes(info.scope)) {
        const { createGroupBackend } = await import('~/utils/group-backend')
        _setGroupBackend(await createGroupBackend(session as never))
        groupAccess.value = 'granted'
      } else {
        groupAccess.value = 'missing'
      }
    } catch (err) {
      console.error('[webring] could not enable group rings', err)
      groupAccess.value = 'missing'
    }
  }

  async function verifySession(session: OAuthSession) {
    try {
      await session.getTokenInfo()
    } catch (err) {
      if (await isSessionLost(err)) endSession()
    }
  }

  function endSession() {
    const hadUser = Boolean(authUser.value)
    _setAirspace(null)
    _setPrivateBackend(null)
    _setGroupBackend(null)
    _clearGroupAccounts()
    connectedGroups.value = []
    void disconnectGroups(oauth)
    groupAccess.value = 'unknown'
    privateAccess.value = 'unknown'
    uploadAccess.value = 'unknown'
    connected.value = false
    rememberIdentity(null)
    authUser.value = null
    if (!hadUser) return

    const t = nuxtApp.vueApp.config.globalProperties.$t as (key: string) => string
    toast.add({
      id: 'session-expired',
      title: t('login.expired'),
      icon: 'i-pixelarticons-login',
      ui: { icon: 'rtl:-scale-x-100' },
      color: 'warning',
      actions: [{ label: t('common.signIn'), onClick: () => void router.push('/login') }],
    })
  }

  watch(online, (isOnline) => {
    if (isOnline) void reconnect()
  })

  if (remembered) {
    _markAuthReady()
    if (online.value) connecting = connect().finally(() => (connecting = null))
    return
  }
  if (!hasSession() && !isOAuthCallback()) {
    _markAuthReady()
    return
  }
  connecting = connect().finally(() => {
    connecting = null
    _markAuthReady()
  })
})

function hasSession(): boolean {
  try {
    return Boolean(localStorage.getItem(OAUTH_SESSION_KEY))
  } catch {
    return false
  }
}

function isOAuthCallback(): boolean {
  return [window.location.hash.slice(1), window.location.search.slice(1)].some((query) => {
    const params = new URLSearchParams(query)
    return params.has('state') && (params.has('code') || params.has('error'))
  })
}

const LAST_DID_KEY = 'webring-last-did'

async function isSessionLost(err: unknown): Promise<boolean> {
  const { TokenInvalidError, TokenRefreshError, TokenRevokedError } = await import('@atproto/oauth-client-browser')
  return err instanceof TokenRefreshError || err instanceof TokenRevokedError || err instanceof TokenInvalidError
}

function clearIfAccountChanged(did: string): void {
  let last: string | null = null
  try {
    last = localStorage.getItem(LAST_DID_KEY)
  } catch {
    last = null
  }
  const changed = Boolean(last && last !== did)
  if (changed) {
    try {
      localStorage.removeItem('webring-accent')
    } catch {}
    usePreferencesMeta().value = { synced: false }
  }
  try {
    localStorage.setItem(LAST_DID_KEY, did)
  } catch {}
}

function safeGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}
function safeSet(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value)
  } catch {}
}
function safeRemove(key: string): void {
  try {
    sessionStorage.removeItem(key)
  } catch {}
}
