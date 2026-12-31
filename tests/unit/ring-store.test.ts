import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRingStore } from '~~/server/utils/ring-store'
import type { SavedRing } from '~~/shared/webring/rotation'

const blobs = vi.hoisted(() => ({ delete: vi.fn(), get: vi.fn(), getWithMetadata: vi.fn(), setJSON: vi.fn() }))
const getStore = vi.hoisted(() => vi.fn())
const getDeployStore = vi.hoisted(() => vi.fn())

vi.mock('@netlify/blobs', () => ({ getDeployStore, getStore }))

const ring = (savedAt: number): SavedRing => ({ savedAt, sites: [] })

beforeEach(() => {
  vi.clearAllMocks()
  getStore.mockReturnValue(blobs)
  getDeployStore.mockReturnValue(blobs)
})

describe('createRingStore', () => {
  it('keeps rings in memory outside of Netlify', async () => {
    const store = createRingStore('')
    expect(await store.read('a')).toBeNull()
    await store.update('a', () => ring(1))
    await store.update('a', (saved) => ring(saved!.savedAt + 1))
    expect(await store.read('a')).toEqual(ring(2))
    await store.remove('a')
    expect(await store.read('a')).toBeNull()
    expect(getStore).not.toHaveBeenCalled()
  })

  it('gives previews a store of their own', async () => {
    blobs.get.mockResolvedValue(ring(1))
    expect(await createRingStore('production').read('a')).toEqual(ring(1))
    expect(getDeployStore).not.toHaveBeenCalled()
    await createRingStore('deploy-preview').remove('a')
    expect(getDeployStore).toHaveBeenCalledOnce()
    expect(blobs.delete).toHaveBeenCalledWith('a')
  })

  it('applies a change again when someone else saved first', async () => {
    blobs.getWithMetadata.mockResolvedValueOnce(null).mockResolvedValueOnce({ data: ring(5), etag: '"5"' })
    blobs.setJSON.mockResolvedValueOnce({ modified: false }).mockResolvedValueOnce({ modified: true })
    await createRingStore('production').update('a', (saved) => ring((saved?.savedAt ?? 0) + 1))
    expect(blobs.setJSON.mock.calls).toEqual([
      ['a', ring(1), { onlyIfNew: true }],
      ['a', ring(6), { onlyIfMatch: '"5"' }],
    ])
  })

  it('gives up when a ring keeps changing', async () => {
    blobs.getWithMetadata.mockResolvedValue(null)
    blobs.setJSON.mockResolvedValue({ modified: false })
    await expect(createRingStore('production').update('a', () => ring(1))).rejects.toThrow('kept changing')
  })
})
