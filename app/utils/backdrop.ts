import type { SpriteName } from './sprites'
import { SPRITES, mirrorSprite, spriteToTrailPath } from './sprites'

export const FLYER_GAP = 48
const FLYER_SLACK = 160
const SWING: Partial<Record<FlyerMove, number>> = {
  hover: Math.sin((4 * Math.PI) / 180),
  sway: Math.sin((8 * Math.PI) / 180),
  tilt: Math.sin((8 * Math.PI) / 180),
}

export const LANES: readonly Lane[] = [
  {
    top: 16,
    duration: 64,
    phase: 0.1,
    sprites: [
      { sprite: 'smileCloud', scale: 6, sky: 'day', trail: false },
      { sprite: 'controller', body: 'var(--pink)', scale: 4, move: 'tilt' },
      { sprite: 'note', scale: 4, move: 'sway' },
      { sprite: 'butterfly', scale: 3, move: 'flap' },
    ],
  },
  {
    top: 36,
    duration: 48,
    phase: 0.35,
    reverse: true,
    sprites: [
      { sprite: 'ufo', scale: 4, move: 'hover' },
      { sprite: 'coin', scale: 4, move: 'spin' },
      { sprite: 'star', scale: 4 },
      { sprite: 'heart', scale: 5 },
    ],
  },
  {
    top: 57,
    duration: 52,
    phase: 0.6,
    sprites: [
      { sprite: 'controller', body: 'var(--cyan)', scale: 4, move: 'tilt' },
      { sprite: 'logo', scale: 3 },
      { sprite: 'butterfly', scale: 3, move: 'flap' },
      { sprite: 'note', scale: 3, move: 'sway' },
    ],
  },
  {
    top: 77,
    duration: 56,
    phase: 0.85,
    reverse: true,
    sprites: [
      { sprite: 'coin', scale: 4, move: 'spin' },
      { sprite: 'controller', body: 'var(--green)', scale: 4, move: 'tilt' },
      { sprite: 'smileCloud', scale: 5, sky: 'day', trail: false },
      { sprite: 'heart', scale: 4 },
    ],
  },
]

export const MURALS: readonly Mural[] = [
  { sprite: 'smileCloud', side: 'start', column: 1, size: 'lg' },
  { sprite: 'heart', side: 'start', column: 2, size: 'sm', tall: true },
  { sprite: 'buddy', body: 'var(--green)', side: 'start', column: 3, size: 'lg' },
  { sprite: 'flower', side: 'start', column: 2, size: 'sm' },
  { sprite: 'tree', body: 'var(--green)', side: 'start', column: 6, size: 'lg' },
  { sprite: 'sun', side: 'end', column: 3, size: 'lg' },
  { sprite: 'note', side: 'end', column: 1, size: 'sm' },
  { sprite: 'rainbow', side: 'end', column: 1, size: 'lg' },
  { sprite: 'heart', side: 'end', column: 2, size: 'sm', tall: true },
  { sprite: 'cat', body: 'var(--orange)', side: 'end', column: 4, size: 'lg' },
]

export const MURAL_LAYOUTS = ['sm', 'sm-tall', 'lg', 'lg-tall'] as const

export function createFlyers(lanes: readonly Lane[], random: () => number): Flyer[] {
  return lanes.flatMap((lane) => {
    const reverse = lane.reverse ?? false
    const sprites = shuffle(lane.sprites, random)
    const reaches = sprites.map((sprite) => getFlyerReach(sprite, reverse))
    const lead = Math.ceil(
      Math.max(...reaches.map(({ width }) => width)) + Math.max(...reaches.map(({ swing }) => swing)),
    )
    const spans = sprites.map(() => lead + FLYER_GAP + Math.round(random() * FLYER_SLACK))
    const track = spans.reduce((sum, span) => sum + span, 0)
    const offset = random()

    const flyers: Flyer[] = []
    let start = 0
    for (const [index, sprite] of sprites.entries()) {
      const progress = (offset + start / track) % 1
      start += spans[index] ?? 0
      flyers.push({
        ...sprite,
        delay: -lane.duration * progress,
        duration: lane.duration,
        lead,
        rest: progress,
        reverse,
        top: lane.top,
        track,
      })
    }
    return flyers
  })
}

export function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

export function stackMurals(murals: readonly Mural[]): StackedMural[] {
  const stacked = murals.map((mural) => ({ mural, slots: {} as Partial<Record<MuralLayout, MuralSlot>> }))

  for (const layout of MURAL_LAYOUTS) {
    for (const side of ['start', 'end'] as const) {
      const column = stacked.filter(({ mural }) => mural.side === side && isMuralShown(mural, layout))
      const total = column.reduce((sum, { mural }) => sum + SPRITES[mural.sprite].length, 0)
      let before = 0
      for (const [index, entry] of column.entries()) {
        entry.slots[layout] = { before, count: column.length, slot: index + 1, total }
        before += SPRITES[entry.mural.sprite].length
      }
    }
  }

  return stacked
}

function getFlyerReach({ move, scale, sprite, trail }: LaneSprite, reverse: boolean) {
  const rows = SPRITES[sprite]
  const width = rows[0]?.length ?? 0
  const path =
    trail === false ? null : spriteToTrailPath(reverse ? mirrorSprite(rows) : rows, reverse ? 'right' : 'left')
  const columns = Math.max(width + 2, path?.maxX ?? 0) - Math.min(-1, path?.minX ?? 0)
  const swing = (move && SWING[move]) ?? 0
  return { swing: 2 * swing * (rows.length + 3) * scale, width: columns * scale }
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[shuffled[index], shuffled[other]] = [shuffled[other]!, shuffled[index]!]
  }
  return shuffled
}

function isMuralShown(mural: Mural, layout: MuralLayout) {
  if (mural.size === 'lg' && !layout.startsWith('lg')) return false
  return !mural.tall || layout.endsWith('tall')
}

export interface LaneSprite {
  body?: string
  move?: FlyerMove
  scale: number
  sky?: 'day'
  sprite: SpriteName
  trail?: false
}

export interface Lane {
  duration: number
  phase: number
  reverse?: boolean
  sprites: readonly LaneSprite[]
  top: number
}

export interface Flyer extends LaneSprite {
  delay: number
  duration: number
  lead: number
  rest: number
  reverse: boolean
  top: number
  track: number
}

export interface Mural {
  body?: string
  column: number
  side: 'end' | 'start'
  size: 'lg' | 'sm'
  sprite: SpriteName
  tall?: boolean
}

export interface MuralSlot {
  before: number
  count: number
  slot: number
  total: number
}

export interface StackedMural {
  mural: Mural
  slots: Partial<Record<MuralLayout, MuralSlot>>
}

type FlyerMove = 'flap' | 'hover' | 'spin' | 'sway' | 'tilt'

export type MuralLayout = (typeof MURAL_LAYOUTS)[number]
