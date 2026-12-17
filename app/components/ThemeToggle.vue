<script setup lang="ts">
const colorMode = useColorMode()

const isDark = computed(() => colorMode.value === 'dark')
</script>

<template>
  <ClientOnly>
    <UButton
      :icon="isDark ? 'i-lucide-moon' : 'i-lucide-sun'"
      color="neutral"
      variant="ghost"
      size="sm"
      :aria-label="isDark ? $t('theme.toLight') : $t('theme.toDark')"
      @click="colorMode.preference = isDark ? 'light' : 'dark'"
    />
    <template #fallback>
      <div class="size-7" />
    </template>
  </ClientOnly>
</template>
