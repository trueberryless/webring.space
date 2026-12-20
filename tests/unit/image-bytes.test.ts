import { describe, expect, it } from 'vitest'
import { findImageMetadata, sniffImageType, stripImageMetadata } from '~~/shared/webring/image-bytes'
import { chunkTypes, png, webp } from '../support/images'

const EXIF = 0x08
const XMP = 0x04
const ICC = 0x20
const ALPHA = 0x10

function pngTypes(bytes: Uint8Array) {
  return chunkTypes(bytes, 8, (view, at) => 12 + view.getUint32(at))
}

function webpTypes(bytes: Uint8Array) {
  return chunkTypes(bytes, 12, (view, at) => {
    const size = view.getUint32(at + 4, true)
    return 8 + size + (size % 2)
  })
}

describe('sniffImageType', () => {
  it('reads the format from the first bytes, not the file name', () => {
    expect(sniffImageType(png())).toBe('png')
    expect(sniffImageType(webp(0))).toBe('webp')
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg')
    expect(sniffImageType(new TextEncoder().encode('GIF89a'))).toBe('gif')
    expect(sniffImageType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
  })
})

describe('stripImageMetadata', () => {
  it('keeps only the PNG chunks that draw the picture', () => {
    const dirty = png('tEXt', 'eXIf', 'iTXt', 'zTXt', 'tIME', 'iCCP', 'pHYs', 'tRNS')
    expect(findImageMetadata(dirty)).toEqual(['tEXt', 'eXIf', 'iTXt', 'zTXt', 'tIME', 'iCCP', 'pHYs'])
    const clean = stripImageMetadata(dirty)
    expect(pngTypes(clean)).toEqual(['IHDR', 'tRNS', 'IDAT', 'IEND'])
    expect(findImageMetadata(clean)).toEqual([])
    expect(clean.subarray(0, 8)).toEqual(dirty.subarray(0, 8))
  })

  it('removes EXIF, XMP and ICC from WebP and clears their flags', () => {
    const dirty = webp(EXIF | XMP | ICC | ALPHA, 'ICCP', 'EXIF', 'XMP ')
    expect(findImageMetadata(dirty)).toEqual(['ICCP', 'EXIF', 'XMP', 'VP8X flags'])
    const clean = stripImageMetadata(dirty)
    expect(webpTypes(clean)).toEqual(['VP8X', 'VP8 '])
    expect(clean[20]).toBe(ALPHA)
    expect(new DataView(clean.buffer).getUint32(4, true)).toBe(clean.length - 8)
    expect(findImageMetadata(clean)).toEqual([])
  })

  it('leaves clean files as they are', () => {
    expect(stripImageMetadata(png())).toEqual(png())
    expect(stripImageMetadata(webp(ALPHA))).toEqual(webp(ALPHA))
  })

  it('refuses other formats and cut off files', () => {
    expect(() => stripImageMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1]))).toThrow('PNG and WebP')
    expect(() => stripImageMetadata(png('tEXt').subarray(0, 30))).toThrow('cut off')
    expect(() => stripImageMetadata(webp(0, 'EXIF').subarray(0, 36))).toThrow('cut off')
    expect(findImageMetadata(new Uint8Array([1, 2, 3]))).toEqual([])
  })
})
