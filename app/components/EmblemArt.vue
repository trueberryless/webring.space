<script setup lang="ts">
import type { EmblemEntry } from '~/utils/emblems'

const { entry } = defineProps<{ entry: EmblemEntry }>()

const sprite = computed(() => {
  if (entry.kind !== 'sprite') return null
  const rows = SPRITES[entry.sprite]
  return { height: rows.length, paths: spriteToPaths(rows, spritePalette()), width: rows[0]!.length }
})
</script>

<template>
  <svg
    v-if="sprite"
    xmlns="http://www.w3.org/2000/svg"
    class="emblem-art"
    :viewBox="`0 0 ${sprite.width} ${sprite.height}`"
    shape-rendering="crispEdges"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="path in sprite.paths" :key="path.fill" :d="path.d" :fill="path.fill" />
  </svg>
  <UIcon v-else-if="entry.kind === 'pixel'" :name="entry.icon" class="emblem-art text-[#1b1035]" aria-hidden="true" />
</template>

<style scoped>
.emblem-art {
  width: 66%;
  height: 66%;
}

svg.emblem-art {
  filter: drop-shadow(0.06em 0.06em 0 rgb(27 16 53 / 0.25));
}
</style>
