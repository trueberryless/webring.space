const DELETED_RINGS_KEY = 'webring-deleted-rings'

export function rememberDeletedRings(uris: readonly string[]): void {
  try {
    sessionStorage.setItem(DELETED_RINGS_KEY, JSON.stringify([...new Set([...deletedRings(), ...uris])]))
  } catch {}
}

export function withoutDeletedRings<T extends { uri: string }>(rings: readonly T[]): T[] {
  const deleted = new Set(deletedRings())
  return rings.filter((ring) => !deleted.has(ring.uri))
}

function deletedRings(): string[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(DELETED_RINGS_KEY) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}
