import type { PrivateRef, PrivateRingData } from '../../shared/webring/private'
import { privateRingView } from '../../shared/webring/private'
import type { RingView } from '../../shared/webring/ring'
import { createCache } from './cache'

const RING_TTL_MS = 60 * 1000

export interface PrivateSource {
  read: (ref: PrivateRef) => Promise<PrivateRingData | null>
}

export function createPrivateRings(source: PrivateSource | null) {
  const rings = createCache<RingView | null>(RING_TTL_MS)

  async function load(ref: PrivateRef): Promise<RingView | null> {
    if (!source) return null
    const data = await source.read(ref)
    return data ? privateRingView(ref, data) : null
  }

  function ring(ref: PrivateRef, fresh = false): Promise<RingView | null> {
    return rings.get(`${ref.authority} ${ref.skey}`, () => load(ref), fresh)
  }

  return { ring }
}
