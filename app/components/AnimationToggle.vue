<script setup lang="ts">
const { label = false } = defineProps<{ label?: boolean }>()
const { paused, setPaused } = useAnimations()
</script>

<template>
  <ClientOnly>
    <UButton
      :icon="paused ? 'i-pixelarticons-play' : 'i-pixelarticons-pause'"
      :label="label ? (paused ? $t('motion.play') : $t('motion.pause')) : undefined"
      :aria-label="label ? undefined : paused ? $t('motion.play') : $t('motion.pause')"
      color="neutral"
      :variant="label ? 'subtle' : 'ghost'"
      size="sm"
      @click="setPaused(!paused)"
    />
    <template #fallback>
      <div class="size-[2.125rem]" />
    </template>
  </ClientOnly>
</template>
