const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const PNG_KEEP = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'])
const WEBP_DROP = new Set(['EXIF', 'XMP ', 'ICCP'])
const VP8X_METADATA_FLAGS = 0x20 | 0x08 | 0x04

export type ImageKind = 'gif' | 'jpeg' | 'png' | 'webp'

export function sniffImageType(bytes: Uint8Array): ImageKind | null {
  if (PNG_SIGNATURE.every((byte, i) => bytes[i] === byte)) return 'png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp'
  if (ascii(bytes, 0, 4) === 'GIF8') return 'gif'
  return null
}

export function stripImageMetadata(bytes: Uint8Array): Uint8Array {
  const kind = sniffImageType(bytes)
  if (kind === 'png') return stripPng(bytes)
  if (kind === 'webp') return stripWebp(bytes)
  throw new Error('Only PNG and WebP pictures can be cleaned.')
}

export function findImageMetadata(bytes: Uint8Array): string[] {
  const kind = sniffImageType(bytes)
  if (kind === 'png') return pngChunks(bytes).flatMap((c) => (PNG_KEEP.has(c.type) ? [] : [c.type]))
  if (kind !== 'webp') return []
  const found = webpChunks(bytes).flatMap((c) => (WEBP_DROP.has(c.type) ? [c.type.trim()] : []))
  const header = webpChunks(bytes).find((c) => c.type === 'VP8X')
  if (header && (bytes[header.start + 8]! & VP8X_METADATA_FLAGS) !== 0) found.push('VP8X flags')
  return found
}

function stripPng(bytes: Uint8Array): Uint8Array {
  const kept = pngChunks(bytes).filter((c) => PNG_KEEP.has(c.type))
  return concat([bytes.subarray(0, 8), ...kept.map((c) => bytes.subarray(c.start, c.end))])
}

function pngChunks(bytes: Uint8Array): Chunk[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const chunks: Chunk[] = []
  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset)
    const end = offset + 12 + length
    if (end > bytes.length) break
    chunks.push({ type: ascii(bytes, offset + 4, 4), start: offset, end })
    offset = end
  }
  if (offset !== bytes.length) throw new Error('The PNG file is cut off.')
  return chunks
}

function stripWebp(bytes: Uint8Array): Uint8Array {
  const parts = webpChunks(bytes)
    .filter((c) => !WEBP_DROP.has(c.type))
    .map((c) => {
      const part = bytes.slice(c.start, c.end)
      if (c.type === 'VP8X') part[8] = part[8]! & ~VP8X_METADATA_FLAGS
      return part
    })
  const body = concat([new TextEncoder().encode('WEBP'), ...parts])
  const header = new Uint8Array(8)
  header.set(new TextEncoder().encode('RIFF'))
  new DataView(header.buffer).setUint32(4, body.length, true)
  return concat([header, body])
}

function webpChunks(bytes: Uint8Array): Chunk[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const chunks: Chunk[] = []
  let offset = 12
  while (offset + 8 <= bytes.length) {
    const size = view.getUint32(offset + 4, true)
    const end = offset + 8 + size + (size % 2)
    if (end > bytes.length) break
    chunks.push({ type: ascii(bytes, offset, 4), start: offset, end })
    offset = end
  }
  if (offset !== bytes.length) throw new Error('The WebP file is cut off.')
  return chunks
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length))
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

interface Chunk {
  end: number
  start: number
  type: string
}
