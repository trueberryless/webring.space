import type { Emblem, IconRef } from '~~/shared/webring/icon'
import { ICON_MAX_BYTES, iconBlob } from '~~/shared/webring/icon'
import { findImageMetadata, sniffImageType, stripImageMetadata } from '~~/shared/webring/image-bytes'

export async function resolveIcon(choice: IconChoice | null | undefined, upload: Uploader): Promise<ResolvedIcon> {
  if (!choice) return {}
  if (choice.kind === 'emblem') return { emblem: choice.emblem }
  if (choice.kind === 'stored') return { icon: choice.icon }

  const bytes = await cleanPicture(choice.blob)
  const mimeType = sniffImageType(bytes) === 'png' ? 'image/png' : 'image/webp'
  const uploaded = await upload(bytes, { mimeType, maxBytes: ICON_MAX_BYTES })
  return { icon: { cid: uploaded.cid, mimeType, size: uploaded.size } }
}

export async function cleanPicture(blob: Blob): Promise<Uint8Array> {
  const bytes = stripImageMetadata(new Uint8Array(await blob.arrayBuffer()))
  const left = findImageMetadata(bytes)
  if (left.length) throw new Error(`The picture still carries ${left.join(', ')}.`)
  if (bytes.byteLength > ICON_MAX_BYTES) throw new Error('The picture is larger than 1 MB.')
  return bytes
}

export function iconFields(resolved: ResolvedIcon) {
  return {
    ...(resolved.icon ? { icon: iconBlob(resolved.icon) } : {}),
    ...(resolved.emblem ? { emblem: resolved.emblem } : {}),
  }
}

export function iconChoiceOf(ring: { icon?: IconRef; emblem?: Emblem }): IconChoice | null {
  if (ring.icon) return { kind: 'stored', icon: ring.icon }
  if (ring.emblem) return { kind: 'emblem', emblem: ring.emblem }
  return null
}

export type IconChoice =
  | { emblem: Emblem; kind: 'emblem' }
  | { icon: IconRef; kind: 'stored' }
  | { blob: Blob; kind: 'upload'; preview: string }

export type Uploader = (
  bytes: Uint8Array,
  options: { maxBytes: number; mimeType: string },
) => Promise<{ cid: string; size: number }>

export interface ResolvedIcon {
  emblem?: Emblem
  icon?: IconRef
}
