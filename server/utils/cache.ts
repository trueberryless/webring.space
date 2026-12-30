interface Entry<T> {
  value: Promise<T>
  expires: number
}

export function createCache<T>(ttlMs: number, now: () => number = Date.now) {
  const entries = new Map<string, Entry<T>>()

  function removeExpired(): void {
    for (const [key, entry] of entries) {
      if (entry.expires > now()) return
      entries.delete(key)
    }
  }

  function get(key: string, load: () => Promise<T>, fresh = false): Promise<T> {
    removeExpired()
    const hit = entries.get(key)
    if (hit && !fresh) return hit.value
    const value = load()
    entries.delete(key)
    entries.set(key, { value, expires: now() + ttlMs })
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key)
    })
    return value
  }

  return { get, clear: () => entries.clear(), size: () => entries.size }
}
