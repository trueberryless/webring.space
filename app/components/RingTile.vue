<script setup lang="ts">
const { seed, name, size = 'md' } = defineProps<{ seed: string; name: string; size?: 'md' | 'lg' }>()

const letter = computed(() => [...name.trim()][0]?.toUpperCase() ?? '?')
const color = computed(() => paletteColor(seed))
</script>

<template>
  <span
    class="ring-tile font-arcade grid shrink-0 place-items-center border-(length:--edge) border-[#1b1035] text-[#1b1035]"
    :class="
      size === 'lg' ? 'size-16 text-xl shadow-[4px_4px_0_var(--ink)]' : 'size-10 text-xs shadow-[3px_3px_0_var(--ink)]'
    "
    :style="{ backgroundColor: color }"
    aria-hidden="true"
  >
    {{ letter }}
  </span>
</template>
