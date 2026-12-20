<script setup lang="ts">
const {
  size = 28,
  decorative = false,
  shadow = false,
} = defineProps<{ size?: number | string; decorative?: boolean; shadow?: boolean }>()

const GRID = SPRITES.logo.length
const paths = spriteToPaths(SPRITES.logo, { ...spritePalette(), w: 'var(--accent-contrast)' })
const silhouette = spriteToPaths(SPRITES.logo, { a: 'var(--ink)', k: 'var(--ink)', w: 'var(--ink)' })

const extent = computed(() => (shadow ? GRID + 1 : GRID))
const pixels = computed(() => (Number(size) / GRID) * extent.value)
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :viewBox="`0 0 ${extent} ${extent}`"
    :width="pixels"
    :height="pixels"
    shape-rendering="crispEdges"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : 'webring.space'"
    :aria-hidden="decorative ? 'true' : undefined"
    focusable="false"
  >
    <g v-if="shadow" transform="translate(1 1)">
      <path v-for="path in silhouette" :key="path.fill" :d="path.d" :fill="path.fill" />
    </g>
    <path v-for="path in paths" :key="path.fill" :d="path.d" :fill="path.fill" />
  </svg>
</template>
