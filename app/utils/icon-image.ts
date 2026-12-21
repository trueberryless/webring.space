export const ICON_SIZE = 256
export const MAX_ZOOM = 6
export const MIN_ZOOM = 0.5
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
export const PIXEL_LEVELS = { off: 0, fine: 48, chunky: 32, blocky: 16 } as const

export const PICTURE_BACKGROUNDS = {
  pink: '#ff5fa8',
  yellow: '#ffd23f',
  cyan: '#3fc9ff',
  green: '#3fdc7c',
  orange: '#ff8c42',
  violet: '#a27bff',
  white: '#ffffff',
  dark: '#352a6e',
} as const

export const ARCADE_PALETTE: readonly Rgb[] = [
  [0x1b, 0x10, 0x35],
  [0xff, 0xff, 0xff],
  [0xff, 0x5f, 0xa8],
  [0xff, 0xd2, 0x3f],
  [0x3f, 0xc9, 0xff],
  [0x3f, 0xdc, 0x7c],
  [0xff, 0x8c, 0x42],
  [0xa2, 0x7b, 0xff],
  [0x2f, 0x68, 0xc5],
  [0x8a, 0x80, 0x9e],
]

const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const DITHER_SPREAD = 48
const FOCUS_CENTER_BIAS = 0.15
const SVG_RASTER_SIZE = 1024
const SVG_LENGTH_RE = /^\s*(\d*\.?\d+)\s*(px)?\s*$/
const SVG_VIEWBOX_SPLIT_RE = /[\s,]+/

export function checkUpload(file: { size: number; type: string }): UploadProblem | null {
  if (!file.type.startsWith('image/')) return 'notImage'
  if (file.size > MAX_UPLOAD_BYTES) return 'tooBig'
  return null
}

export function createCrop(width: number, height: number, focus: Point = { x: 0.5, y: 0.5 }): Crop {
  return clampCrop({ x: focus.x * width, y: focus.y * height, zoom: 1 }, width, height)
}

export function clampCrop(crop: Crop, width: number, height: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, crop.zoom))
  const half = Math.min(width, height) / zoom / 2
  return { x: clampAxis(crop.x, half, width), y: clampAxis(crop.y, half, height), zoom }
}

export function cropRect(crop: Crop, width: number, height: number): Rect {
  const { x, y, zoom } = clampCrop(crop, width, height)
  const size = Math.min(width, height) / zoom
  return { x: x - size / 2, y: y - size / 2, size }
}

export function panCrop(crop: Crop, dx: number, dy: number, width: number, height: number): Crop {
  return clampCrop({ ...crop, x: crop.x + dx, y: crop.y + dy }, width, height)
}

export function zoomCrop(crop: Crop, zoom: number, width: number, height: number, focus?: Point): Crop {
  const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
  if (!focus) return clampCrop({ ...crop, zoom: next }, width, height)
  const ratio = crop.zoom / next
  return clampCrop(
    { x: focus.x + (crop.x - focus.x) * ratio, y: focus.y + (crop.y - focus.y) * ratio, zoom: next },
    width,
    height,
  )
}

export function placePicture(rect: Rect, width: number, height: number, size: number): Placement {
  const scale = size / rect.size
  return { x: -rect.x * scale, y: -rect.y * scale, width: width * scale, height: height * scale }
}

export function getSvgSize(attributes: SvgAttributes, longSide = SVG_RASTER_SIZE): Size {
  const width = parseSvgLength(attributes.width)
  const height = parseSvgLength(attributes.height)
  const box = parseViewBox(attributes.viewBox)
  const ratio = width && height ? width / height : box ? box.width / box.height : 1
  if (ratio >= 1) return { width: longSide, height: Math.max(1, Math.round(longSide / ratio)) }
  return { width: Math.max(1, Math.round(longSide * ratio)), height: longSide }
}

export function getSvgViewBox(attributes: SvgAttributes): string | null {
  if (parseViewBox(attributes.viewBox)) return null
  const width = parseSvgLength(attributes.width)
  const height = parseSvgLength(attributes.height)
  return width && height ? `0 0 ${width} ${height}` : null
}

export function findFocus(luma: ArrayLike<number>, width: number, height: number): Point {
  if (width === height || width < 3 || height < 3) return { x: 0.5, y: 0.5 }
  const wide = width > height
  const length = wide ? width : height
  const window = wide ? height : width
  const energy = Array.from({ length }, () => 0)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const gx = Math.abs(luma[i + 1]! - luma[i - 1]!)
      const gy = Math.abs(luma[i + width]! - luma[i - width]!)
      energy[wide ? x : y]! += gx + gy
    }
  }

  const total = energy.reduce((sum, value) => sum + value, 0)
  if (!total) return { x: 0.5, y: 0.5 }
  let sum = energy.slice(0, window).reduce((a, b) => a + b, 0)
  let best = { score: -Infinity, start: 0 }
  for (let start = 0; start + window <= length; start++) {
    if (start > 0) sum += energy[start + window - 1]! - energy[start - 1]!
    const center = (start + window / 2) / length
    const score = sum / total - Math.abs(center - 0.5) * FOCUS_CENTER_BIAS
    if (score > best.score) best = { score, start }
  }
  const center = (best.start + window / 2) / length
  return wide ? { x: center, y: 0.5 } : { x: 0.5, y: center }
}

export function quantize(data: Uint8ClampedArray, width: number, palette: readonly Rgb[], dither = true): void {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) {
      data[i + 3] = 0
      continue
    }
    const pixel = i / 4
    const cell = (Math.floor(pixel / width) % 4) * 4 + ((pixel % width) % 4)
    const offset = dither ? (BAYER_4[cell]! / 16 - 0.5) * DITHER_SPREAD : 0
    const [r, g, b] = nearest(palette, data[i]! + offset, data[i + 1]! + offset, data[i + 2]! + offset)
    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
    data[i + 3] = 255
  }
}

export function lumaOf(data: Uint8ClampedArray): Uint8Array {
  const out = new Uint8Array(data.length / 4)
  for (let i = 0; i < out.length; i++) {
    out[i] = (data[i * 4]! * 299 + data[i * 4 + 1]! * 587 + data[i * 4 + 2]! * 114) / 1000
  }
  return out
}

function clampAxis(center: number, half: number, length: number): number {
  const low = Math.min(half, length - half)
  const high = Math.max(half, length - half)
  return Math.min(high, Math.max(low, center))
}

function parseSvgLength(value: string | null | undefined): number | undefined {
  const match = value?.match(SVG_LENGTH_RE)
  const length = match ? Number(match[1]) : 0
  return length > 0 ? length : undefined
}

function parseViewBox(value: string | null | undefined): Size | undefined {
  const parts = value?.trim().split(SVG_VIEWBOX_SPLIT_RE).map(Number)
  if (parts?.length !== 4) return undefined
  const [, , width = 0, height = 0] = parts
  return width > 0 && height > 0 ? { width, height } : undefined
}

function nearest(palette: readonly Rgb[], r: number, g: number, b: number): Rgb {
  let best = palette[0]!
  let bestDistance = Infinity
  for (const color of palette) {
    const dr = r - color[0]
    const dg = g - color[1]
    const db = b - color[2]
    const distance = 2 * dr * dr + 4 * dg * dg + 3 * db * db
    if (distance < bestDistance) {
      best = color
      bestDistance = distance
    }
  }
  return best
}

export type PixelLevel = keyof typeof PIXEL_LEVELS
export type Rgb = readonly [number, number, number]
export type UploadProblem = 'notImage' | 'tooBig'

export interface Crop {
  x: number
  y: number
  zoom: number
}

export interface Point {
  x: number
  y: number
}

export interface Rect {
  size: number
  x: number
  y: number
}

export interface Placement {
  height: number
  width: number
  x: number
  y: number
}

export type PictureBackground = keyof typeof PICTURE_BACKGROUNDS

export interface Size {
  height: number
  width: number
}

export interface SvgAttributes {
  height?: string | null
  viewBox?: string | null
  width?: string | null
}
