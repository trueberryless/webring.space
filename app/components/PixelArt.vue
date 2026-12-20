<script setup lang="ts">
import type { SpriteName } from '~/utils/sprites'

const {
  sprite,
  scale = 4,
  body,
  colors,
  mirrored = false,
  outline = false,
  tiled = false,
  trail = false,
} = defineProps<{
  sprite: SpriteName
  scale?: number
  body?: string
  colors?: Record<string, string>
  mirrored?: boolean
  outline?: boolean
  tiled?: boolean
  trail?: boolean
}>()

const rows = computed(() => (mirrored ? mirrorSprite(SPRITES[sprite]) : SPRITES[sprite]))
const width = computed(() => rows.value[0]!.length)
const height = computed(() => rows.value.length)
const paths = computed(() => {
  const palette = { ...spritePalette(body), ...colors }
  return tiled ? spriteToTilePaths(rows.value, palette) : spriteToPaths(rows.value, palette)
})
const outlinePath = computed(() => (outline ? spriteToOutlinePath(rows.value) : ''))
const trailPath = computed(() => (trail ? spriteToTrailPath(rows.value, mirrored ? 'right' : 'left') : null))
const box = computed(() => {
  const pad = outline ? 1 : 0
  const minX = Math.min(-pad, trailPath.value?.minX ?? 0)
  const maxX = Math.max(width.value + pad * 2, trailPath.value?.maxX ?? 0)
  return { minX, minY: -pad, width: maxX - minX, height: height.value + pad * 3 }
})
const size = computed(() =>
  tiled
    ? { width: `calc(${width.value} * var(--tile))`, height: `calc(${height.value} * var(--tile))` }
    : { width: `${box.value.width * scale}px`, height: `${box.value.height * scale}px` },
)
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :viewBox="`${box.minX} ${box.minY} ${box.width} ${box.height}`"
    :style="size"
    shape-rendering="crispEdges"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="outlinePath">
      <path class="pixel-shadow" :d="outlinePath" transform="translate(1 1)" fill="var(--grout)" />
      <path class="pixel-outline" :d="outlinePath" fill="var(--paper)" />
    </template>
    <path v-if="trailPath" class="pixel-trail" :d="trailPath.d" fill="var(--grout)" />
    <path v-for="path in paths" :key="path.fill" :d="path.d" :fill="path.fill" />
  </svg>
</template>
