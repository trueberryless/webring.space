<script setup lang="ts">
const { size = 28, decorative = false } = defineProps<{ size?: number | string; decorative?: boolean }>()

const paths = spriteToPaths(SPRITES.logo, { ...spritePalette(), w: 'var(--accent-contrast)' })
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 16 16"
    :width="size"
    :height="size"
    shape-rendering="crispEdges"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : 'webring.space'"
    :aria-hidden="decorative ? 'true' : undefined"
    focusable="false"
  >
    <path v-for="path in paths" :key="path.fill" :d="path.d" :fill="path.fill" />
  </svg>
</template>
