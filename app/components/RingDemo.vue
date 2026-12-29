<script setup lang="ts">
import type { SpriteName } from '~/utils/sprites'

const SITES: readonly { address: string; sprite: SpriteName; body?: string }[] = [
  { address: 'alice.example', sprite: 'cat', body: 'var(--orange)' },
  { address: 'bob.example', sprite: 'rocket' },
  { address: 'carol.example', sprite: 'flower' },
  { address: 'dave.example', sprite: 'mug', body: 'var(--cyan)' },
]

const index = ref(0)
const site = computed(() => SITES[index.value]!)

function go(step: 1 | -1) {
  index.value = (index.value + step + SITES.length) % SITES.length
}
</script>

<template>
  <div class="retro-panel" data-ring-demo>
    <p
      class="border-b-(length:--edge) border-(--ink) px-4 py-2 text-center text-sm"
      dir="ltr"
      role="status"
      aria-live="polite"
    >
      {{ site.address }}
    </p>
    <div class="grid h-36 place-items-center" aria-hidden="true">
      <PixelArt :key="site.address" :sprite="site.sprite" :body="site.body" :scale="6" />
    </div>
    <div class="flex justify-center gap-2" dir="ltr" aria-hidden="true">
      <span
        v-for="(item, position) in SITES"
        :key="item.address"
        class="size-3 border-2 border-(--ink)"
        :class="position === index ? 'bg-accent' : ''"
      />
    </div>
    <div class="flex items-center justify-between gap-2 p-3">
      <UButton
        icon="i-pixelarticons-arrow-left"
        :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
        color="neutral"
        variant="subtle"
        :label="$t('widget.prev')"
        @click="go(-1)"
      />
      <UButton
        trailing-icon="i-pixelarticons-arrow-right"
        :ui="{ trailingIcon: 'rtl:-scale-x-100' }"
        :label="$t('widget.next')"
        @click="go(1)"
      />
    </div>
  </div>
</template>
