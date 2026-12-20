export const EMBLEM_COLORS = ['pink', 'yellow', 'cyan', 'green', 'orange', 'violet'] as const
export const ICON_TYPES = ['image/png', 'image/webp'] as const
export const ICON_MAX_BYTES = 1_000_000

const EMBLEM_NAME_RE = /^[a-z]+:[a-z0-9-]{1,48}$/
const CID_RE = /^b[a-z2-7]{20,100}$/

export type EmblemColor = (typeof EMBLEM_COLORS)[number]
type IconType = (typeof ICON_TYPES)[number]

export function normalizeIcon(raw: unknown): IconRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const blob = raw as Record<string, unknown>
  const cid = cidOf(blob.ref) ?? (typeof blob.cid === 'string' ? blob.cid : undefined)
  const mimeType = ICON_TYPES.find((type) => type === blob.mimeType)
  const size = typeof blob.size === 'number' && blob.size > 0 ? blob.size : undefined
  if (!cid || !isCid(cid) || !mimeType) return undefined
  return { cid, mimeType, ...(size ? { size } : {}) }
}

export function normalizeEmblem(raw: unknown): Emblem | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { name, color } = raw as Record<string, unknown>
  if (typeof name !== 'string' || !EMBLEM_NAME_RE.test(name)) return undefined
  const known = EMBLEM_COLORS.find((c) => c === color)
  return { name, ...(known ? { color: known } : {}) }
}

export function iconBlob(icon: IconRef) {
  return { $type: 'blob', ref: { $link: icon.cid }, mimeType: icon.mimeType, size: icon.size ?? 0 } as const
}

export function iconPath(did: string, cid: string): string {
  return `/icon/${encodeURIComponent(did)}/${cid}`
}

export function isCid(value: string): boolean {
  return CID_RE.test(value)
}

function cidOf(ref: unknown): string | undefined {
  if (typeof ref === 'string') return ref
  if (!ref || typeof ref !== 'object') return undefined
  const link = (ref as Record<string, unknown>).$link
  if (typeof link === 'string') return link
  const text = String(ref)
  return text.startsWith('b') ? text : undefined
}

export interface Emblem {
  color?: EmblemColor
  name: string
}

export interface IconRef {
  cid: string
  mimeType: IconType
  size?: number
}
