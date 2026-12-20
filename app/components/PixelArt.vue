<script setup lang="ts">
import type { SpriteName } from '~/utils/sprites'

const {
  sprite,
  scale = 4,
  body,
  colors,
  tiled = false,
} = defineProps<{
  sprite: SpriteName
  scale?: number
  body?: string
  colors?: Record<string, string>
  tiled?: boolean
}>()

const rows = computed(() => SPRITES[sprite])
const width = computed(() => rows.value[0]!.length)
const height = computed(() => rows.value.length)
const paths = computed(() => {
  const palette = { ...spritePalette(body), ...colors }
  return tiled ? spriteToTilePaths(rows.value, palette) : spriteToPaths(rows.value, palette)
})
const size = computed(() =>
  tiled
    ? { width: `calc(${width.value} * var(--tile))`, height: `calc(${height.value} * var(--tile))` }
    : { width: `${width.value * scale}px`, height: `${height.value * scale}px` },
)
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :viewBox="`0 0 ${width} ${height}`"
    :style="size"
    shape-rendering="crispEdges"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="path in paths" :key="path.fill" :d="path.d" :fill="path.fill" />
  </svg>
</template>
