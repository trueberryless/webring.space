import { vi } from 'vitest'

export function createSession(did = 'did:plc:me') {
  return { did, getTokenInfo: vi.fn(async () => ({ expired: false })), signOut: vi.fn(async () => undefined) }
}

export const oauth = {
  init: vi.fn(async (): Promise<unknown> => null),
  signIn: vi.fn(async () => undefined),
  revoke: vi.fn(async () => undefined),
  client: {
    sessionGetter: { delStored: vi.fn(async (_did: string) => undefined) },
    readCallbackParams: vi.fn((): URLSearchParams | null => null),
    signInPopup: vi.fn(async (_identifier: string, _options?: unknown): Promise<unknown> =>
      createSession('did:plc:group'),
    ),
    restore: vi.fn(async (did: string, _refresh?: boolean): Promise<unknown> => createSession(did)),
  },
}

export const createBrowserOAuth = vi.fn(async (_options: unknown) => oauth)
