import { vi } from 'vitest'

export function createLexMocks() {
  const space = {
    clearRecords: vi.fn(async () => ({})),
    deleteRecord: vi.fn(async () => ({})),
    getRecord: vi.fn(async () => ({ body: { value: { name: 'Secret', joinPolicy: 'invite', createdAt: 'T' } } })),
    listRecords: vi.fn(),
    putRecord: vi.fn(async () => ({})),
    writers: vi.fn(async function* () {
      yield { $type: 'com.atproto.space.defs#repoWrite', repo: 'did:plc:friend' }
      yield { $type: 'com.atproto.space.defs#repoRemoved', repo: 'did:plc:gone' }
    }),
  }
  const policy = {
    members: vi.fn(async function* () {
      yield { did: 'did:plc:friend', read: true, write: true }
      yield { did: 'did:plc:appview', read: true }
    }),
    putMembers: vi.fn(async () => undefined),
    removeMembers: vi.fn(async () => undefined),
  }
  const manager = { deleteSpace: vi.fn(async () => undefined) }
  return {
    space,
    policy,
    manager,
    openSpace: vi.fn(() => space),
    createSpace: vi.fn(async () => space),
    managerOpen: vi.fn(async () => policy),
    listSpaces: vi.fn(),
    delegation: vi.fn(() => async () => 'token'),
  }
}

export function lexSpaceModule(lex: ReturnType<typeof createLexMocks>) {
  return {
    MemberspacePolicyManager: vi.fn(),
    SpaceClient: { openSpace: lex.openSpace, createSpace: lex.createSpace },
    SpaceReader: { openSpace: lex.openSpace },
    SpaceManager: Object.assign(
      vi.fn(function () {
        return lex.manager
      }),
      { open: lex.managerOpen },
    ),
    delegationTokenProviderFor: lex.delegation,
    listSpaces: lex.listSpaces,
    memberspace: { policy: { $build: (value: object) => ({ $type: 'com.atproto.memberspace.policy', ...value }) } },
  }
}

export function sitePages(records: Record<string, { rkey: string; value: unknown }[]>) {
  return async ({ repo }: { repo: string }) => {
    if (!(repo in records)) throw new Error('RepoNotFound')
    return { body: { records: records[repo] } }
  }
}
