import { getDeployStore, getStore } from '@netlify/blobs'
import type { SavedRing } from '../../shared/webring/rotation'

const STORE = 'rings'
const TIMEOUT_MS = 3000
const MAX_ATTEMPTS = 6

export interface RingStore {
  read: (key: string) => Promise<SavedRing | null>
  remove: (key: string) => Promise<void>
  update: (key: string, change: (saved: SavedRing | null) => SavedRing) => Promise<void>
}

export function createRingStore(deployContext: string): RingStore {
  return deployContext ? createBlobStore(deployContext === 'production') : createMemoryStore()
}

export function createMemoryStore(): RingStore {
  const rings = new Map<string, SavedRing>()
  return {
    read: async (key) => rings.get(key) ?? null,
    remove: async (key) => void rings.delete(key),
    update: async (key, change) => void rings.set(key, change(rings.get(key) ?? null)),
  }
}

function createBlobStore(isProduction: boolean): RingStore {
  function open() {
    const options = { fetch: fetchWithTimeout, name: STORE }
    return isProduction ? getStore(options) : getDeployStore(options)
  }

  return {
    read: async (key) => (await open().get(key, { type: 'json' })) as SavedRing | null,
    remove: (key) => open().delete(key),
    async update(key, change) {
      const store = open()
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const entry = await store.getWithMetadata(key, { consistency: 'strong', type: 'json' })
        const next = change((entry?.data as SavedRing | undefined) ?? null)
        const condition = entry?.etag ? { onlyIfMatch: entry.etag } : { onlyIfNew: true as const }
        const { modified } = await store.setJSON(key, next, condition)
        if (modified) return
      }
      throw new Error(`\`${key}\` kept changing while it was being saved.`)
    },
  }
}

const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
