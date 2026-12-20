const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

export function png(...types: string[]): Uint8Array<ArrayBuffer> {
  const chunks = ['IHDR', ...types, 'IDAT', 'IEND'].map((type) => pngChunk(type, type === 'IEND' ? 0 : 4))
  return join([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ...chunks])
}

export function webp(flags: number, ...types: string[]): Uint8Array<ArrayBuffer> {
  const vp8x = riffChunk('VP8X', [flags, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  const body = join([text('WEBP'), vp8x, ...types.map((type) => riffChunk(type, [1, 2, 3])), riffChunk('VP8 ', [9, 9])])
  const header = join([text('RIFF'), new Uint8Array(4)])
  new DataView(header.buffer).setUint32(4, body.length, true)
  return join([header, body])
}

export function chunkTypes(bytes: Uint8Array, offset: number, size: (view: DataView, at: number) => number): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const types: string[] = []
  let at = offset
  while (at + 8 <= bytes.length) {
    const isPng = offset === 8
    types.push(String.fromCharCode(...bytes.subarray(isPng ? at + 4 : at, isPng ? at + 8 : at + 4)))
    at += size(view, at)
  }
  return types
}

function pngChunk(type: string, length: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(12 + length)
  const view = new DataView(out.buffer)
  view.setUint32(0, length)
  out.set(text(type), 4)
  out.fill(7, 8, 8 + length)
  let crc = 0xffffffff
  for (const byte of out.subarray(4, 8 + length)) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  view.setUint32(8 + length, (crc ^ 0xffffffff) >>> 0)
  return out
}

function riffChunk(type: string, data: number[]): Uint8Array<ArrayBuffer> {
  const padded = data.length % 2 ? [...data, 0] : data
  const out = join([text(type), new Uint8Array(4), new Uint8Array(padded)])
  new DataView(out.buffer).setUint32(4, data.length, true)
  return out
}

function text(value: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(value)
}

function join(parts: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}
