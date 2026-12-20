<script setup lang="ts">
import type { SpriteName } from '~/utils/sprites'

const {
  sprite,
  scale = 4,
  body,
  colors,
} = defineProps<{ sprite: SpriteName; scale?: number; body?: string; colors?: Record<string, string> }>()

const rows = computed(() => SPRITES[sprite])
const width = computed(() => rows.value[0]!.length)
const height = computed(() => rows.value.length)
const paths = computed(() => spriteToPaths(rows.value, { ...spritePalette(body), ...colors }))
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :viewBox="`0 0 ${width} ${height}`"
    :width="width * scale"
    :height="height * scale"
    shape-rendering="crispEdges"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="path in paths" :key="path.fill" :d="path.d" :fill="path.fill" />
  </svg>
</template>
