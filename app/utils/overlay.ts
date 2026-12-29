import type { Member, RingView } from '~~/shared/webring/ring'

export interface RingOverlay {
  added: Member[]
  edited: Record<string, Pick<Member, 'url' | 'title' | 'description'>>
  left: string[]
  accepted: string[]
  removed: string[]
  unblocked: string[]
  ring?: Pick<RingView, 'name' | 'description' | 'homepage' | 'icon' | 'emblem' | 'joinPolicy' | 'directory'>
}

export function emptyOverlay(): RingOverlay {
  return { added: [], edited: {}, left: [], accepted: [], removed: [], unblocked: [] }
}

function byJoin(a: Member, b: Member): number {
  return a.joinedAt.localeCompare(b.joinedAt) || a.uri.localeCompare(b.uri)
}

export function applyOverlay(view: RingView, overlay: RingOverlay): RingView {
  const ring = { ...view, ...overlay.ring }
  const blocked = [...new Set([...view.blocked, ...overlay.removed])]
    .filter((did) => !overlay.unblocked.includes(did))
    .sort()
  const known = new Set([...view.members, ...view.pending].map((m) => m.uri))
  const fresh = overlay.added.filter((m) => !known.has(m.uri) && !blocked.includes(m.did))
  const owner = view.did
  const isListed = (m: Member) =>
    ring.joinPolicy === 'open' || ring.joinPolicy === 'group' || m.did === owner || overlay.accepted.includes(m.uri)

  const all = [...view.members, ...view.pending, ...fresh]
    .filter((m) => !overlay.left.includes(m.uri) && !overlay.removed.includes(m.did))
    .map((m) => Object.assign({}, m, overlay.edited[m.uri]))
  const wasListed = new Set(view.members.map((m) => m.uri))
  const members = all.filter((m) => wasListed.has(m.uri) || isListed(m)).sort(byJoin)
  const listed = new Set(members.map((m) => m.uri))
  const pending = all.filter((m) => !listed.has(m.uri)).sort(byJoin)

  return { ...ring, members, pending, blocked }
}
