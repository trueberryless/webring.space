const SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
]

export const KONAMI_LENGTH = SEQUENCE.length

export function nextKonamiProgress(progress: number, key: string): number {
  const normalized = key.length === 1 ? key.toLowerCase() : key
  if (normalized === SEQUENCE[progress]) return progress + 1
  if (normalized !== SEQUENCE[0]) return 0
  return progress === 2 ? 2 : 1
}
