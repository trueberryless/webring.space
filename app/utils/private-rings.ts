import type { PrivateRef, PrivateRingData } from '~~/shared/webring/private'

export interface PrivateMember {
  did: string
  read: boolean
  write: boolean
}

export interface PrivateBackend {
  create: (ref: PrivateRef, ring: unknown, readers: readonly string[]) => Promise<void>
  deleteSite: (ref: PrivateRef, rkey: string) => Promise<void>
  destroy: (ref: PrivateRef) => Promise<void>
  discover: () => Promise<PrivateRef[]>
  invite: (ref: PrivateRef, did: string) => Promise<void>
  leave: (ref: PrivateRef) => Promise<void>
  members: (ref: PrivateRef) => Promise<PrivateMember[]>
  putRing: (ref: PrivateRef, ring: unknown) => Promise<void>
  putSite: (ref: PrivateRef, rkey: string, site: unknown) => Promise<void>
  read: (ref: PrivateRef) => Promise<PrivateRingData>
  remove: (ref: PrivateRef, did: string) => Promise<void>
}

let backend: PrivateBackend | null = null

export function _setPrivateBackend(next: PrivateBackend | null): void {
  backend = next
}

export function privateBackend(): PrivateBackend | null {
  return backend
}

export function requirePrivateBackend(): PrivateBackend {
  if (!backend) throw new Error('Private rings need the permission to use private spaces.')
  return backend
}
