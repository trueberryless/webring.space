import { useI18n } from 'vue-i18n'

const TYPING_SELECTOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

export function useCoinRain() {
  return useState<number>('webring-coin-rain', () => 0)
}

export function useKonamiCode() {
  const rain = useCoinRain()
  const toast = useToast()
  const { t } = useI18n()
  let progress = 0

  function trackKey(event: KeyboardEvent) {
    if (event.target instanceof Element && event.target.closest(TYPING_SELECTOR)) return
    progress = nextKonamiProgress(progress, event.key)
    if (progress < KONAMI_LENGTH) return
    progress = 0
    rain.value++
    toast.add({
      id: 'konami',
      title: t('konami.title'),
      description: t('konami.body'),
      icon: 'i-pixelarticons-coin',
      color: 'warning',
    })
  }

  onMounted(() => window.addEventListener('keydown', trackKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', trackKey))
}
