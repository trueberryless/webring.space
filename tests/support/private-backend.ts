import { vi } from 'vitest'
import type { PrivateBackend, PrivateMember } from '~/utils/private-rings'
import type { PrivateRecord, PrivateRef } from '~~/shared/webring/private'

interface FakeSpace {
  ring: unknown
  sites: PrivateRecord[]
  members: PrivateMember[]
}

export function createFakePrivateBackend(me = 'did:plc:me') {
  const spaces = new Map<string, FakeSpace>()
  const key = (ref: PrivateRef) => `${ref.authority}/${ref.skey}`
  const get = (ref: PrivateRef) => {
    const space = spaces.get(key(ref))
    if (!space) throw new Error('SpaceNotFound')
    return space
  }

  const backend = {
    spaces,
    create: vi.fn(async (ref: PrivateRef, ring: unknown, readers: readonly string[]) => {
      spaces.set(key(ref), { ring, sites: [], members: readers.map((did) => ({ did, read: true, write: false })) })
    }),
    deleteSite: vi.fn(async (ref: PrivateRef, rkey: string) => {
      const space = get(ref)
      space.sites = space.sites.filter((s) => !(s.repo === me && s.rkey === rkey))
    }),
    destroy: vi.fn(async (ref: PrivateRef) => void spaces.delete(key(ref))),
    discover: vi.fn(async () =>
      [...spaces.keys()].map((k) => {
        const [authority, skey] = k.split('/') as [string, string]
        return { authority, skey }
      }),
    ),
    invite: vi.fn(async (ref: PrivateRef, did: string) => {
      get(ref).members.push({ did, read: true, write: true })
    }),
    leave: vi.fn(async (ref: PrivateRef) => {
      const space = get(ref)
      space.sites = space.sites.filter((s) => s.repo !== me)
    }),
    members: vi.fn(async (ref: PrivateRef) => get(ref).members),
    putRing: vi.fn(async (ref: PrivateRef, ring: unknown) => {
      get(ref).ring = ring
    }),
    putSite: vi.fn(async (ref: PrivateRef, rkey: string, value: unknown) => {
      const space = get(ref)
      space.sites = [...space.sites.filter((s) => !(s.repo === me && s.rkey === rkey)), { repo: me, rkey, value }]
    }),
    read: vi.fn(async (ref: PrivateRef) => ({ ring: get(ref).ring, sites: get(ref).sites })),
    remove: vi.fn(async (ref: PrivateRef, did: string) => {
      const space = get(ref)
      space.members = space.members.filter((m) => m.did !== did)
    }),
  } satisfies PrivateBackend & { spaces: Map<string, FakeSpace> }
  return backend
}
