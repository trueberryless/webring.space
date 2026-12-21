import { describe, expect, it } from 'vitest'
import { FLYER_GAP, LANES, MURALS, MURAL_LAYOUTS, createFlyers, createRandom, stackMurals } from '~/utils/backdrop'
import type { Flyer, MuralLayout, StackedMural } from '~/utils/backdrop'
import { SPRITES, mirrorSprite, spriteToTrailPath } from '~/utils/sprites'

const TILE = 12
const HEADER = 59
const CONTENT = 1000
const MIN_WIDTH = { sm: 1312, lg: 1440 }
const SHORT_HEIGHTS = Array.from({ length: 7 }, (_, index) => 720 + index * 40)
const TALL_HEIGHTS = Array.from({ length: 17 }, (_, index) => 960 + index * 40)
const VIEWPORTS = [320, 375, 430, 768, 1024, 1280, 1440, 1920, 2560]
const SEEDS = Array.from({ length: 24 }, (_, index) => index * 7919 + 1)
const SWING = { hover: 4, sway: 8, tilt: 8 }
const flyers = createFlyers(LANES, createRandom(1))
const stacked = stackMurals(MURALS)

describe('createFlyers', () => {
  it('keeps a gap between flyers in a lane on every screen width', () => {
    for (const seed of SEEDS) {
      const lanes = groupByLane(createFlyers(LANES, createRandom(seed)))
      for (const viewport of VIEWPORTS) {
        for (const lane of lanes) {
          const duration = lane[0]!.duration
          for (let step = 0; step < 60; step++) {
            const boxes = lane.map((flyer) => flyerBox(flyer, flyerX(flyer, (duration * step) / 60, viewport)))
            expect(minGap(boxes), `seed ${seed}, ${viewport}px, step ${step}`).toBeGreaterThanOrEqual(FLYER_GAP)
          }
        }
      }
    }
  })

  it('keeps a gap between flyers when motion is reduced', () => {
    for (const seed of SEEDS) {
      for (const viewport of VIEWPORTS) {
        for (const lane of groupByLane(createFlyers(LANES, createRandom(seed)))) {
          const boxes = lane.map((flyer) => flyerBox(flyer, flyer.rest * flyerSpan(flyer, viewport)))
          expect(minGap(boxes), `seed ${seed}, ${viewport}px`).toBeGreaterThanOrEqual(FLYER_GAP)
        }
      }
    }
  })

  it('wraps each flyer around off screen', () => {
    for (const viewport of VIEWPORTS) {
      for (const flyer of flyers) {
        const span = flyerSpan(flyer, viewport)
        expect(flyerBox(flyer, -flyer.lead)[1], flyer.sprite).toBeLessThanOrEqual(0)
        expect(flyerBox(flyer, span - flyer.lead)[0], flyer.sprite).toBeGreaterThanOrEqual(viewport)
      }
    }
  })

  it('shuffles each lane differently per seed', () => {
    const arrangement = (seed: number) =>
      createFlyers(LANES, createRandom(seed)).map((flyer) => `${flyer.sprite}@${flyer.delay.toFixed(3)}`)
    expect(arrangement(42)).toEqual(arrangement(42))
    expect(new Set(SEEDS.map((seed) => arrangement(seed).join())).size).toBe(SEEDS.length)
    expect(new Set(SEEDS.map((seed) => createFlyers(LANES, createRandom(seed))[0]!.sprite)).size).toBeGreaterThan(1)
  })

  it('keeps lanes that fly the same way on separate rows on short screens', () => {
    for (let height = 320; height <= 1600; height += 20) {
      for (const reverse of [false, true]) {
        const rows = LANES.filter((lane) => (lane.reverse ?? false) === reverse).map((lane) =>
          laneRow(lane.top, height),
        )
        if (!reverse) rows.push([height - 65, height - 24])
        for (const [index, row] of rows.entries()) {
          for (const other of rows.slice(index + 1)) {
            expect(overlaps(row, other), `${height}px: ${row} and ${other}`).toBe(false)
          }
        }
      }
    }
  })

  it('keeps the lanes and the walker on separate rows', () => {
    for (const height of [...SHORT_HEIGHTS, ...TALL_HEIGHTS]) {
      const rows = [...LANES.map((lane) => laneRow(lane.top, height)), [height - 65, height - 24] as const]
      for (const [index, row] of rows.entries()) {
        for (const other of rows.slice(index + 1)) {
          expect(overlaps(row, other), `${height}px: ${row} and ${other}`).toBe(false)
        }
      }
    }
  })
})

describe('stackMurals', () => {
  it('numbers each side of every layout from the top', () => {
    const lgStart = stacked.filter(({ mural, slots }) => mural.side === 'start' && slots.lg)
    expect(lgStart.map(({ mural }) => mural.sprite)).toEqual(['smileCloud', 'buddy', 'flower', 'tree'])
    expect(lgStart.map(({ slots }) => slots.lg?.slot)).toEqual([1, 2, 3, 4])
    expect(lgStart.map(({ slots }) => slots.lg?.before)).toEqual([0, 10, 21, 30])
    expect(lgStart[0]?.slots.lg).toMatchObject({ count: 4, total: 40 })
    expect(stacked.filter(({ slots }) => slots['lg-tall'])).toHaveLength(MURALS.length)
    expect(stacked.filter(({ slots }) => slots.sm).map(({ mural }) => mural.sprite)).toEqual(['flower', 'note'])
  })

  it('stacks each side below the header without overlaps', () => {
    for (const layout of MURAL_LAYOUTS) {
      for (const height of layout.endsWith('tall') ? TALL_HEIGHTS : SHORT_HEIGHTS) {
        for (const side of ['start', 'end'] as const) {
          const rows = stacked
            .filter(({ mural, slots }) => mural.side === side && slots[layout])
            .map((entry) => muralRow(entry, layout, height))
          expect(rows[0]?.[0]).toBeGreaterThanOrEqual(HEADER - TILE)
          expect(rows.at(-1)?.[1]).toBeLessThanOrEqual(height)
          for (const [index, row] of rows.slice(1).entries()) {
            expect(row[0], `${layout} ${height}px ${side}`).toBeGreaterThanOrEqual(rows[index]![1] + TILE / 2)
          }
        }
      }
    }
  })

  it('staggers the end side a little lower than the start side', () => {
    for (const layout of MURAL_LAYOUTS) {
      const height = layout.endsWith('tall') ? 1080 : 800
      const [start, end] = (['start', 'end'] as const).map((side) =>
        stacked.find(({ mural, slots }) => mural.side === side && slots[layout]),
      )
      expect(muralRow(end!, layout, height)[0]).toBeGreaterThan(muralRow(start!, layout, height)[0])
    }
  })

  it('leaves as much room above the murals as below them', () => {
    for (const layout of MURAL_LAYOUTS) {
      for (const height of layout.endsWith('tall') ? TALL_HEIGHTS : SHORT_HEIGHTS) {
        const [start, end] = (['start', 'end'] as const).map((side) =>
          stacked.filter(({ mural, slots }) => mural.side === side && slots[layout]),
        )
        const above = muralRow(start![0]!, layout, height)[0] - HEADER
        const below = height - muralRow(end!.at(-1)!, layout, height)[1]
        expect(Math.abs(above - below), `${layout} ${height}px`).toBeLessThanOrEqual(2 * TILE)
      }
    }
  })

  it('fits each mural into the space beside the page', () => {
    for (const { column, size, sprite } of MURALS) {
      expect((column + spriteSize(sprite).width) * TILE).toBeLessThanOrEqual((MIN_WIDTH[size] - CONTENT) / 2)
    }
  })
})

function laneRow(top: number, height: number): Row {
  const y = (top * height) / 100
  const inLane = flyers.filter((flyer) => flyer.top === top)
  return [
    Math.min(...inLane.map((flyer) => y - 8 - flyer.scale - flyerSize(flyer).width * 0.07)),
    Math.max(
      ...inLane.map((flyer) => {
        const { height: tall, width } = flyerSize(flyer)
        return y + tall + (flyer.move === 'hover' ? 12 : 0) + width * 0.07
      }),
    ),
  ]
}

function muralRow({ mural, slots }: StackedMural, layout: MuralLayout, height: number): Row {
  const { before, count, slot, total } = slots[layout]!
  const gap = (height - HEADER - total * TILE) / (count + 1)
  const shift = mural.side === 'start' ? -0.15 : 0.15
  const top = Math.floor((HEADER + gap * (slot + shift) + before * TILE) / TILE) * TILE
  return [top, top + spriteSize(mural.sprite).height * TILE]
}

function flyerSize(flyer: Pick<Flyer, 'reverse' | 'scale' | 'sprite' | 'trail'>) {
  const { height, width } = spriteSize(flyer.sprite)
  const trail =
    flyer.trail === false
      ? null
      : flyer.reverse
        ? spriteToTrailPath(mirrorSprite(SPRITES[flyer.sprite]), 'right')
        : spriteToTrailPath(SPRITES[flyer.sprite], 'left')
  const columns = Math.max(width + 2, trail?.maxX ?? 0) - Math.min(-1, trail?.minX ?? 0)
  return { height: (height + 2) * flyer.scale, width: columns * flyer.scale }
}

function groupByLane(all: Flyer[]) {
  return LANES.map((lane) => all.filter((flyer) => flyer.top === lane.top))
}

function flyerSpan(flyer: Flyer, viewport: number) {
  return Math.max(viewport + 2 * flyer.lead, flyer.track)
}

function flyerX(flyer: Flyer, time: number, viewport: number) {
  const progress = ((((time - flyer.delay) / flyer.duration) % 1) + 1) % 1
  const keyframe = flyer.reverse ? 1 - progress : progress
  return -flyer.lead + keyframe * flyerSpan(flyer, viewport)
}

function flyerBox(flyer: Flyer, x: number): Row {
  const { height, width } = flyerSize(flyer)
  const angle = ((flyer.move && flyer.move in SWING ? SWING[flyer.move as keyof typeof SWING] : 0) * Math.PI) / 180
  const turned = width * Math.cos(angle) + (height + flyer.scale) * Math.sin(angle)
  const center = x + width / 2
  return [center - Math.max(width, turned) / 2, center + Math.max(width, turned) / 2]
}

function minGap(boxes: Row[]) {
  const sorted = boxes.toSorted((a, b) => a[0] - b[0])
  return Math.min(...sorted.slice(1).map((box, index) => box[0] - sorted[index]![1]))
}

function spriteSize(sprite: keyof typeof SPRITES) {
  const rows = SPRITES[sprite]
  return { height: rows.length, width: rows[0]?.length ?? 0 }
}

function overlaps([start, end]: Row, [otherStart, otherEnd]: Row) {
  return start < otherEnd && otherStart < end
}

type Row = readonly [number, number]
