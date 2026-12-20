<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const route = useRoute()
const centered = computed(() => route.meta.centered === true)

const main = ref<HTMLElement | null>(null)

function skipToContent(event: MouseEvent) {
  event.preventDefault()
  main.value?.focus()
  main.value?.scrollIntoView({ block: 'start' })
}

const toast = useToast()
const { t } = useI18n()

onMounted(() => {
  try {
    if (sessionStorage.getItem(DATA_DELETED_KEY) !== '1') return
    sessionStorage.removeItem(DATA_DELETED_KEY)
  } catch {
    return
  }
  toast.add({
    title: t('settings.deleteAllDone'),
    description: t('settings.deleteAllDoneBody'),
    color: 'success',
    icon: 'i-pixelarticons-checkbox-on',
    duration: 10000,
  })
})
</script>

<template>
  <div
    class="isolate flex min-h-dvh flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-(--ink)"
  >
    <a href="#main-content" class="skip-link" @click="skipToContent">{{ $t('a11y.skipToContent') }}</a>
    <AppBackdrop />
    <AppHeader />
    <InstallBanner />
    <TranslationBanner />

    <main
      id="main-content"
      ref="main"
      tabindex="-1"
      class="flex flex-1 flex-col px-(--page-pad) pt-6 pb-[calc(var(--bottom-nav-height)+1.75rem)] focus:outline-none md:pt-10 md:pb-4"
    >
      <div class="page-content screen" :class="{ 'my-auto': centered }">
        <slot />
      </div>
    </main>

    <AppFooter />
    <AppBottomNav />
    <CoinRain />
  </div>
</template>
