import type { Airspace } from 'airspace'
import type { BrowserOAuth } from 'airspace/oauth/browser'
import type { collections, spaces } from '~~/shared/atproto/collections'

export type WebringAirspace = Airspace<typeof collections, typeof spaces>

export const SIGNIN_HANDLE_KEY = 'webring-signin-handle'
export const SIGNIN_RETRY_KEY = 'webring-signin-retried'
export const SIGNIN_REDIRECT_KEY = 'webring-signin-redirect'
export const SIGNIN_PRIVATE_KEY = 'webring-signin-private'

let _resolveAuthReady!: () => void
export const authReady: Promise<void> = new Promise((resolve) => {
  _resolveAuthReady = resolve
})
export function _markAuthReady(): void {
  _resolveAuthReady()
}

let _oauth: BrowserOAuth | null = null
let _loadOAuth: () => Promise<BrowserOAuth | null> = () => Promise.resolve(null)
let _airspace: WebringAirspace | null = null

export function _setOAuth(client: BrowserOAuth | null) {
  _oauth = client
}

export function _setOAuthLoader(loader: () => Promise<BrowserOAuth | null>) {
  _loadOAuth = loader
}

export async function loadOAuth(): Promise<BrowserOAuth | null> {
  return _oauth ?? (await _loadOAuth())
}

export function _setAirspace(client: WebringAirspace | null) {
  _airspace = client
}

export interface AuthUser {
  did: string
  handle: string | null
}

export function useAuthUser() {
  return useState<AuthUser | null>('webring-auth', () => null)
}

const IDENTITY_KEY = 'webring-identity'

export function rememberedIdentity(): AuthUser | null {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY)
    const parsed = raw ? (JSON.parse(raw) as Partial<AuthUser>) : null
    return parsed?.did ? { did: parsed.did, handle: parsed.handle ?? null } : null
  } catch {
    return null
  }
}

export function rememberIdentity(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(IDENTITY_KEY, JSON.stringify(user))
    else localStorage.removeItem(IDENTITY_KEY)
  } catch {}
}

const GROUPS_KEY = 'webring-groups'
const GROUP_REVOKE_TIMEOUT_MS = 3000

export function rememberedGroups(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((did) => typeof did === 'string') : []
  } catch {
    return []
  }
}

export function rememberGroup(did: string): void {
  saveGroups([...new Set([...rememberedGroups(), did])])
}

export async function disconnectGroups(oauth: BrowserOAuth | null): Promise<void> {
  const groups = rememberedGroups()
  saveGroups([])
  if (!oauth || !groups.length) return
  await Promise.race([Promise.allSettled(groups.map((did) => oauth.revoke(did))), sleep(GROUP_REVOKE_TIMEOUT_MS)])
  const sessions = oauth.client['sessionGetter']
  await Promise.allSettled(groups.map((did) => sessions.delStored(did as `did:plc:${string}`)))
}

function saveGroups(dids: readonly string[]): void {
  try {
    if (dids.length) localStorage.setItem(GROUPS_KEY, JSON.stringify(dids))
    else localStorage.removeItem(GROUPS_KEY)
  } catch {}
}

export type PrivateAccess = 'unknown' | 'granted' | 'missing'

export function usePrivateAccess() {
  return useState<PrivateAccess>('webring-private-access', () => 'unknown')
}

export function useUploadAccess() {
  return useState<PrivateAccess>('webring-upload-access', () => 'unknown')
}

export function useGroupAccess() {
  return useState<PrivateAccess>('webring-group-access', () => 'unknown')
}

export function requestGroupAccess(): Promise<void> {
  return reauthorize(false)
}

export function requestPrivateAccess(): Promise<void> {
  return reauthorize(true)
}

export function requestUploadAccess(): Promise<void> {
  return reauthorize(false)
}

async function reauthorize(forPrivate: boolean): Promise<void> {
  const user = useAuthUser().value
  const oauth = user ? await loadOAuth() : null
  if (!oauth || !user) return
  const identifier = user.handle ?? user.did
  try {
    sessionStorage.setItem(SIGNIN_HANDLE_KEY, identifier)
    sessionStorage.removeItem(SIGNIN_RETRY_KEY)
    if (forPrivate) sessionStorage.setItem(SIGNIN_PRIVATE_KEY, '1')
    sessionStorage.setItem(SIGNIN_REDIRECT_KEY, window.location.pathname + window.location.search)
  } catch {}
  const { scopes } = await import('~~/shared/atproto/collections')
  await oauth.signIn(identifier, { scopes })
}

export function useConnected() {
  return useState('webring-connected', () => false)
}

export function useHydrated() {
  return useState('webring-hydrated', () => false)
}

export function useIsLoggedIn() {
  const user = useAuthUser()
  const hydrated = useHydrated()
  return computed(() => hydrated.value && Boolean(user.value))
}

export function useAirspace(): WebringAirspace | null {
  return _airspace
}

export function onlineAirspace(): WebringAirspace | null {
  return import.meta.client && navigator.onLine ? _airspace : null
}

export function requireAirspace(): WebringAirspace {
  if (!_airspace) throw new Error('webring.space: not authenticated')
  return _airspace
}

export async function signOut(): Promise<void> {
  const user = useAuthUser()
  try {
    const oauth = user.value ? await loadOAuth() : null
    await disconnectGroups(oauth)
    if (oauth && user.value) await oauth.revoke(user.value.did)
  } catch {}
  rememberIdentity(null)
  if (import.meta.client) window.location.href = '/'
}
