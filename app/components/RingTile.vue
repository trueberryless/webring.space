<script setup lang="ts">
import type { Emblem, IconRef } from '~~/shared/webring/icon'
import { iconPath } from '~~/shared/webring/icon'

const {
  did,
  emblem,
  icon,
  name,
  seed,
  size = 'md',
  src,
} = defineProps<{
  did?: string
  emblem?: Emblem
  icon?: IconRef
  name: string
  seed: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  src?: string
}>()

const failed = ref(false)
const picture = computed(() => src ?? (icon && did ? iconPath(did, icon.cid) : undefined))
watch(picture, () => (failed.value = false))

const entry = computed(() => findEmblem(emblem?.name))
const letter = computed(() => [...name.trim()][0]?.toUpperCase() ?? '?')
const color = computed(() => `var(--${emblemColor(entry.value ? emblem : undefined, seed)})`)
const SIZES = {
  sm: 'size-8 text-[0.625rem] shadow-[2px_2px_0_var(--ink)]',
  md: 'size-10 text-xs shadow-[3px_3px_0_var(--ink)]',
  lg: 'size-16 text-xl shadow-[4px_4px_0_var(--ink)]',
  xl: 'size-28 text-4xl shadow-[6px_6px_0_var(--ink)]',
}
</script>

<template>
  <span
    class="ring-tile font-arcade grid shrink-0 place-items-center overflow-hidden border-(length:--edge) border-[#1b1035] text-[#1b1035]"
    :class="SIZES[size]"
    :style="{ backgroundColor: color }"
    aria-hidden="true"
  >
    <img
      v-if="picture && !failed"
      :src="picture"
      alt=""
      class="size-full object-cover"
      width="256"
      height="256"
      loading="lazy"
      decoding="async"
      @error="failed = true"
    />
    <EmblemArt v-else-if="entry" :entry="entry" />
    <template v-else>{{ letter }}</template>
  </span>
</template>
