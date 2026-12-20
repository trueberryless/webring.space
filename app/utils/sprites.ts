export const SPRITES = {
  logo: [
    '..kkkkkkkkkkkk..',
    '.kaaaaaaaaaaaak.',
    'kaaaaaawwaaaaaak',
    'kaaaaaawwaaaaaak',
    'kaaawwaaaawwaaak',
    'kaaawaaaaaawaaak',
    'kaawaaaaaaaawaak',
    'kaawaaaaaaaawaak',
    'kaaaaaaaaaaaaaak',
    'kaawwaaaaaawwaak',
    'kaawwaaaaaawwaak',
    'kaaaaaaaaaaaaaak',
    'kaaaaawwwwaaaaak',
    'kaaaaaaaaaaaaaak',
    '.kaaaaaaaaaaaak.',
    '..kkkkkkkkkkkk..',
  ],
  controller: [
    '...kkkkkkkkkk...',
    '..kwbbbbbbbbbk..',
    '.kbbkbbbbbbbbbk.',
    'kbbkkkbssbbbpbbk',
    'kbbbkbbbbbybbbbk',
    'kbbbbbbbbbbbbbbk',
    'kbbbbkkkkkkbbbbk',
    '.kbbbk....kbbbk.',
    '..kkk......kkk..',
  ],
  coin: ['..kkkk..', '.kyyyyk.', 'kyywyyok', 'kywyyyok', 'kyyyyyok', 'kyyyyook', '.kooook.', '..kkkk..'],
  heart: ['.kk.kk.', 'kwpkppk', 'kpppppk', 'kpppppk', '.kpppk.', '..kpk..', '...k...'],
  star: [
    '....k....',
    '...kyk...',
    'kkkyyykkk',
    'kywyyyyyk',
    '.kyyyyyk.',
    '..kyyyk..',
    '.kyykyyk.',
    '.kyk.kyk.',
    '.kk...kk.',
  ],
  cloud: [
    '.....kkkk.......',
    '...kkwwwwkkkk...',
    '..kwwwwwwwwwwk..',
    '.kwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwk',
    '.kkkkkkkkkkkkkk.',
  ],
} as const satisfies Record<string, readonly string[]>

export type SpriteName = keyof typeof SPRITES

const SPRITE_INK = '#1b1035'

export function spritePalette(body = 'var(--cyan)'): Record<string, string> {
  return {
    a: 'var(--accent)',
    b: body,
    c: 'var(--cyan)',
    g: 'var(--green)',
    k: SPRITE_INK,
    o: 'var(--orange)',
    p: 'var(--pink)',
    s: `color-mix(in srgb, ${body} 60%, ${SPRITE_INK})`,
    v: 'var(--violet)',
    w: '#ffffff',
    y: 'var(--yellow)',
  }
}

export function spriteToPaths(rows: readonly string[], palette: Record<string, string>): SpritePath[] {
  const paths = new Map<string, string>()

  for (const [y, row] of rows.entries()) {
    let x = 0
    while (x < row.length) {
      const char = row[x]!
      let end = x + 1
      while (row[end] === char) end++
      const fill = palette[char]
      if (fill) paths.set(fill, `${paths.get(fill) ?? ''}M${x} ${y}h${end - x}v1h${x - end}z`)
      x = end
    }
  }

  return [...paths].map(([fill, d]) => ({ d, fill }))
}

export interface SpritePath {
  d: string
  fill: string
}
