export const PALETTE = [
  'var(--pink)',
  'var(--yellow)',
  'var(--cyan)',
  'var(--green)',
  'var(--orange)',
  'var(--violet)',
] as const

export function paletteColor(seed: string): (typeof PALETTE)[number] {
  return PALETTE[paletteIndex(seed)]!
}

export function paletteIndex(seed: string): number {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % PALETTE.length
}

export function formatScore(value: number, digits = 3): string {
  return String(Math.max(0, Math.floor(value))).padStart(digits, '0')
}
