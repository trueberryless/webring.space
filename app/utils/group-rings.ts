import type { WebringAirspace } from '~/composables/useAirspace'
import type { PrivateRef } from '~~/shared/webring/private'

export type GroupErrorKey = 'closed' | 'notAdmin' | 'notGroup'

export interface GroupBackend {
  deleteSite: (ref: PrivateRef, rkey: string) => Promise<void>
  discover: () => Promise<PrivateRef[]>
  join: (group: string, host: string) => Promise<'admitted' | 'pending'>
  leave: (ref: PrivateRef) => Promise<void>
  putSite: (ref: PrivateRef, rkey: string, site: unknown) => Promise<void>
}

export interface GroupAccount {
  airspace: WebringAirspace
  createSpace: (skey: string) => Promise<void>
  deleteSpace: (skey: string) => Promise<void>
}

const ERROR_KEYS = new Map<string, GroupErrorKey>([
  ['Forbidden', 'notAdmin'],
  ['JoinClosed', 'closed'],
  ['NotAuthorized', 'notAdmin'],
  ['ScopeMissing', 'notAdmin'],
  ['UnsupportedPolicy', 'notGroup'],
  ['access_denied', 'notAdmin'],
])

let backend: GroupBackend | null = null
const accounts = new Map<string, GroupAccount>()

export function _setGroupBackend(next: GroupBackend | null): void {
  backend = next
}

export function groupBackend(): GroupBackend | null {
  return backend
}

export function requireGroupBackend(): GroupBackend {
  if (!backend) throw new Error('Group rings need the permission to join groups.')
  return backend
}

export function _setGroupAccount(did: string, account: GroupAccount): void {
  accounts.set(did, account)
}

export function _clearGroupAccounts(): void {
  accounts.clear()
}

export function requireGroupAccount(did: string): GroupAccount {
  const account = accounts.get(did)
  if (!account) throw new Error('Sign in as the group to manage its ring.')
  return account
}

export function groupErrorKey(error: unknown): GroupErrorKey | null {
  const { error: code, params } = (error ?? {}) as { error?: unknown; params?: unknown }
  const name = params instanceof URLSearchParams ? params.get('error') : code
  return ERROR_KEYS.get(String(name)) ?? null
}
