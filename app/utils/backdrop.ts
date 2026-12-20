import type { SpriteName } from './sprites'
import { SPRITES } from './sprites'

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

export function createFlyers(lanes: readonly Lane[]): Flyer[] {
  return lanes.flatMap((lane) =>
    lane.sprites.map((sprite, index) => {
      const progress = (lane.phase + index / lane.sprites.length) % 1
      return {
        ...sprite,
        top: lane.top,
        duration: lane.duration,
        reverse: lane.reverse ?? false,
        delay: -lane.duration * progress,
        rest: 4 + progress * 88,
      }
    }),
  )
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

function isMuralShown(mural: Mural, layout: MuralLayout) {
  if (mural.size === 'lg' && !layout.startsWith('lg')) return false
  return !mural.tall || layout.endsWith('tall')
}

export interface LaneSprite {
  body?: string
  move?: 'flap' | 'hover' | 'spin' | 'sway' | 'tilt'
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
  rest: number
  reverse: boolean
  top: number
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

export type MuralLayout = (typeof MURAL_LAYOUTS)[number]
