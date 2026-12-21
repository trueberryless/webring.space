<script setup lang="ts">
const { restoreAccent } = useAccent()
const { restoreAnimations } = useAnimations()
onMounted(() => {
  restoreAccent()
  restoreAnimations()
})
useKonamiCode()

const { current, dir } = useLocale()
const uiLocale = computed(() => uiLocaleFor(current.value))

useHead({
  htmlAttrs: {
    lang: current,
    dir,
  },
})
</script>

<template>
  <UApp
    :locale="uiLocale"
    :dir="dir"
    :toaster="{ ui: { viewport: 'max-md:bottom-[calc(var(--bottom-nav-height)+4.5rem)]' } }"
  >
    <NuxtPwaManifest />
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
