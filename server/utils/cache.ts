interface Entry<T> {
  value: Promise<T>
  expires: number
}

export function createCache<T>(ttlMs: number, now: () => number = Date.now) {
  const entries = new Map<string, Entry<T>>()

  function get(key: string, load: () => Promise<T>, fresh = false): Promise<T> {
    const hit = entries.get(key)
    if (hit && !fresh && hit.expires > now()) return hit.value
    const value = load()
    entries.set(key, { value, expires: now() + ttlMs })
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key)
    })
    return value
  }

  return { get, clear: () => entries.clear() }
}
