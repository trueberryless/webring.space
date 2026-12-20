<script setup lang="ts">
const colorMode = useColorMode()

const isDark = computed(() => colorMode.value === 'dark')
</script>

<template>
  <ClientOnly>
    <UButton
      :icon="isDark ? 'i-pixelarticons-moon' : 'i-pixelarticons-sun'"
      color="neutral"
      variant="ghost"
      size="sm"
      :aria-label="isDark ? $t('theme.toLight') : $t('theme.toDark')"
      @click="colorMode.preference = isDark ? 'light' : 'dark'"
    />
    <template #fallback>
      <div class="size-[2.125rem]" />
    </template>
  </ClientOnly>
</template>
