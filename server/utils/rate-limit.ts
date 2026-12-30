export function createRateLimit(max: number, windowMs: number, now: () => number = Date.now) {
  const counts = new Map<string, number>()
  let resetAt = 0

  return (key: string): boolean => {
    if (now() >= resetAt) {
      counts.clear()
      resetAt = now() + windowMs
    }
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    return count <= max
  }
}
