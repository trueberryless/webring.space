import { describe, expect, it } from 'vitest'
import {
  ARCADE_PALETTE,
  MAX_ZOOM,
  MIN_ZOOM,
  PICTURE_BACKGROUNDS,
  checkUpload,
  getSvgSize,
  getSvgViewBox,
  clampCrop,
  createCrop,
  cropRect,
  findFocus,
  lumaOf,
  panCrop,
  placePicture,
  quantize,
  zoomCrop,
} from '~/utils/icon-image'

describe('PICTURE_BACKGROUNDS', () => {
  it('keeps every background apart from the tile border and shadow', () => {
    const ink = luminanceOf('#1b1035')
    for (const [name, hex] of Object.entries(PICTURE_BACKGROUNDS)) {
      expect((luminanceOf(hex) + 0.05) / (ink + 0.05), name).toBeGreaterThanOrEqual(1.4)
    }
  })
})

describe('checkUpload', () => {
  it('accepts pictures up to 20 MB', () => {
    expect(checkUpload({ type: 'image/heic', size: 1000 })).toBeNull()
    expect(checkUpload({ type: 'application/pdf', size: 1000 })).toBe('notImage')
    expect(checkUpload({ type: 'image/png', size: 21 * 1024 * 1024 })).toBe('tooBig')
  })
})

describe('crop', () => {
  it('starts with the largest square around the focus', () => {
    expect(createCrop(400, 200)).toEqual({ x: 200, y: 100, zoom: 1 })
    expect(cropRect(createCrop(400, 200, { x: 0, y: 0.5 }), 400, 200)).toEqual({ x: 0, y: 0, size: 200 })
    expect(cropRect(createCrop(400, 200, { x: 1, y: 0.5 }), 400, 200)).toEqual({ x: 200, y: 0, size: 200 })
  })

  it('keeps the square inside the picture while panning', () => {
    const crop = createCrop(400, 200)
    expect(panCrop(crop, 50, 0, 400, 200)).toEqual({ x: 250, y: 100, zoom: 1 })
    expect(panCrop(crop, 999, 999, 400, 200)).toEqual({ x: 300, y: 100, zoom: 1 })
    expect(panCrop(crop, -999, 0, 400, 200).x).toBe(100)
  })

  it('zooms between the minimum and the maximum, around a focus point when given', () => {
    const crop = createCrop(400, 400)
    expect(zoomCrop(crop, 99, 400, 400).zoom).toBe(MAX_ZOOM)
    expect(zoomCrop(crop, 0.1, 400, 400).zoom).toBe(MIN_ZOOM)
    const zoomed = zoomCrop(crop, 2, 400, 400, { x: 100, y: 100 })
    expect(zoomed).toEqual({ x: 150, y: 150, zoom: 2 })
    expect(cropRect(zoomed, 400, 400)).toEqual({ x: 50, y: 50, size: 200 })
    expect(clampCrop({ x: -10, y: 900, zoom: 2 }, 400, 400)).toEqual({ x: 100, y: 300, zoom: 2 })
  })
})

describe('zooming out', () => {
  it('keeps the whole picture inside the larger square', () => {
    expect(cropRect({ x: 200, y: 200, zoom: 0.5 }, 400, 400)).toEqual({ x: -200, y: -200, size: 800 })
    expect(clampCrop({ x: -50, y: 900, zoom: 0.5 }, 400, 400)).toEqual({ x: 0, y: 400, zoom: 0.5 })
    expect(clampCrop({ x: 999, y: 100, zoom: 0.8 }, 400, 400)).toEqual({ x: 250, y: 150, zoom: 0.8 })
  })

  it('places the picture in the icon with padding around it', () => {
    const rect = cropRect({ x: 200, y: 200, zoom: 0.5 }, 400, 400)
    expect(placePicture(rect, 400, 400, 256)).toEqual({ x: 64, y: 64, width: 128, height: 128 })
    expect(placePicture(cropRect(createCrop(400, 200), 400, 200), 400, 200, 100)).toEqual({
      x: -50,
      y: -0,
      width: 200,
      height: 100,
    })
  })
})

describe('getSvgSize', () => {
  it('sizes an SVG that only has a viewBox from its aspect ratio', () => {
    expect(getSvgSize({ viewBox: '0 0 128 128' })).toEqual({ width: 1024, height: 1024 })
    expect(getSvgSize({ viewBox: '0,0,200,100' })).toEqual({ width: 1024, height: 512 })
    expect(getSvgSize({ viewBox: '0 0 50 200' }, 400)).toEqual({ width: 100, height: 400 })
  })

  it('prefers absolute width and height over the viewBox', () => {
    expect(getSvgSize({ width: '300px', height: '100', viewBox: '0 0 10 10' }, 300)).toEqual({
      width: 300,
      height: 100,
    })
  })

  it('falls back to a square for relative or missing sizes', () => {
    expect(getSvgSize({ width: '100%', height: '50%' })).toEqual({ width: 1024, height: 1024 })
    expect(getSvgSize({ viewBox: '0 0 0 10' })).toEqual({ width: 1024, height: 1024 })
    expect(getSvgSize({})).toEqual({ width: 1024, height: 1024 })
  })
})

describe('getSvgViewBox', () => {
  it('adds a viewBox only when the SVG has a fixed size and none of its own', () => {
    expect(getSvgViewBox({ width: '64', height: '32' })).toBe('0 0 64 32')
    expect(getSvgViewBox({ width: '64', height: '32', viewBox: '0 0 8 4' })).toBeNull()
    expect(getSvgViewBox({ width: '100%', height: '32' })).toBeNull()
  })
})

describe('findFocus', () => {
  it('moves the square to the busy part of a wide picture', () => {
    const width = 30
    const height = 10
    const luma = new Uint8Array(width * height)
    for (let y = 0; y < height; y++) for (let x = 22; x < 30; x++) luma[y * width + x] = ((x * 7 + y * 13) % 5) * 60
    expect(findFocus(luma, width, height).x).toBeGreaterThan(0.6)
    expect(findFocus(luma, width, height).y).toBe(0.5)
  })

  it('works on tall pictures and falls back to the center', () => {
    const width = 10
    const height = 30
    const luma = new Uint8Array(width * height)
    for (let y = 0; y < 8; y++) for (let x = 0; x < width; x++) luma[y * width + x] = ((x * 7 + y * 13) % 5) * 60
    expect(findFocus(luma, width, height).y).toBeLessThan(0.4)
    expect(findFocus(new Uint8Array(300), width, height)).toEqual({ x: 0.5, y: 0.5 })
    expect(findFocus(new Uint8Array(100), 10, 10)).toEqual({ x: 0.5, y: 0.5 })
  })
})

describe('quantize', () => {
  it('maps every pixel to the arcade palette and drops half transparency', () => {
    const data = new Uint8ClampedArray([250, 90, 160, 255, 10, 10, 10, 200, 1, 2, 3, 20, 255, 255, 250, 255])
    quantize(data, 2, ARCADE_PALETTE, false)
    expect([...data]).toEqual([0xff, 0x5f, 0xa8, 255, 0x1b, 0x10, 0x35, 255, 1, 2, 3, 0, 255, 255, 255, 255])
  })

  it('dithers flat areas into a pattern', () => {
    const data = new Uint8ClampedArray(Array.from({ length: 16 }, () => [180, 170, 200, 255]).flat())
    quantize(data, 4, ARCADE_PALETTE)
    const colors = new Set(Array.from({ length: 16 }, (_, i) => data.slice(i * 4, i * 4 + 3).join()))
    expect(colors.size).toBeGreaterThan(1)
  })
})

describe('lumaOf', () => {
  it('weights the channels like the eye does', () => {
    expect([...lumaOf(new Uint8ClampedArray([255, 255, 255, 255, 255, 0, 0, 255, 0, 255, 0, 255]))]).toEqual([
      255, 76, 149,
    ])
  })
})

function luminanceOf(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
