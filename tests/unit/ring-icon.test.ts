import { describe, expect, it, vi } from 'vitest'
import type { Uploader } from '~/utils/ring-icon'
import { cleanPicture, iconChoiceOf, iconFields, resolveIcon } from '~/utils/ring-icon'
import { findImageMetadata } from '~~/shared/webring/image-bytes'
import { png, webp } from '../support/images'

const CID = 'bafkreibme22gw2h7y2h7tg2fhqotaqjucnbc24deqo72b6mkl2egezxhvy'
const upload = () => vi.fn<Uploader>(async (bytes) => ({ cid: CID, size: bytes.length }))

describe('resolveIcon', () => {
  it('uploads a cleaned copy of a new picture', async () => {
    const send = upload()
    const blob = new Blob([png('eXIf', 'tEXt')], { type: 'image/png' })
    const resolved = await resolveIcon({ kind: 'upload', blob, preview: 'blob:x' }, send)
    const [bytes, options] = send.mock.calls[0]!
    expect(findImageMetadata(bytes)).toEqual([])
    expect(options).toEqual({ mimeType: 'image/png', maxBytes: 1_000_000 })
    expect(resolved).toEqual({ icon: { cid: CID, mimeType: 'image/png', size: bytes.length } })
  })

  it('names WebP pictures by their bytes', async () => {
    const send = upload()
    await resolveIcon({ kind: 'upload', blob: new Blob([webp(0x08, 'EXIF')]), preview: '' }, send)
    expect(send.mock.calls[0]![1].mimeType).toBe('image/webp')
  })

  it('keeps emblems and stored pictures without uploading', async () => {
    const send = upload()
    expect(await resolveIcon({ kind: 'emblem', emblem: { name: 'sprite:cat' } }, send)).toEqual({
      emblem: { name: 'sprite:cat' },
    })
    const icon = { cid: CID, mimeType: 'image/png' as const, size: 3 }
    expect(await resolveIcon({ kind: 'stored', icon }, send)).toEqual({ icon })
    expect(await resolveIcon(null, send)).toEqual({})
    expect(send).not.toHaveBeenCalled()
  })
})

describe('cleanPicture', () => {
  it('refuses pictures it cannot clean or that are too large', async () => {
    await expect(cleanPicture(new Blob([new Uint8Array([0xff, 0xd8, 0xff])]))).rejects.toThrow('PNG and WebP')
    const huge = new Blob([png().subarray(0, 8), pngChunkOf(1_000_000), png().subarray(-12)])
    await expect(cleanPicture(huge)).rejects.toThrow('1 MB')
  })
})

describe('icon fields', () => {
  it('turns a resolved icon into record fields and back into a choice', () => {
    const icon = { cid: CID, mimeType: 'image/webp' as const, size: 3 }
    expect(iconFields({ icon })).toEqual({
      icon: { $type: 'blob', ref: { $link: CID }, mimeType: 'image/webp', size: 3 },
    })
    expect(iconFields({ emblem: { name: 'pixel:music' } })).toEqual({ emblem: { name: 'pixel:music' } })
    expect(iconFields({})).toEqual({})
    expect(iconChoiceOf({ icon, emblem: { name: 'pixel:music' } })).toEqual({ kind: 'stored', icon })
    expect(iconChoiceOf({ emblem: { name: 'pixel:music' } })).toEqual({
      kind: 'emblem',
      emblem: { name: 'pixel:music' },
    })
    expect(iconChoiceOf({})).toBeNull()
  })
})

function pngChunkOf(length: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(12 + length)
  new DataView(out.buffer).setUint32(0, length)
  out.set(new TextEncoder().encode('IDAT'), 4)
  return out
}
