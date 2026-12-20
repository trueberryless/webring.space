const STORAGE_KEY = 'webring-animations'
const PAUSED_CLASS = 'motion-paused'

export function useAnimations() {
  const paused = useState<boolean>('webring-animations-paused', () => false)

  function apply() {
    if (!import.meta.client) return
    document.documentElement.classList.toggle(PAUSED_CLASS, paused.value)
  }

  function setPaused(value: boolean) {
    paused.value = value
    apply()
    try {
      localStorage.setItem(STORAGE_KEY, value ? 'paused' : 'playing')
    } catch {}
  }

  function restoreAnimations() {
    let stored: string | null = null
    try {
      stored = localStorage.getItem(STORAGE_KEY)
    } catch {
      stored = null
    }
    paused.value = stored ? stored === 'paused' : prefersReducedMotion()
    apply()
  }

  return { paused, setPaused, restoreAnimations }
}
