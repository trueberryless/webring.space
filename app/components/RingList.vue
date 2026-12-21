<script setup lang="ts">
import type { RingSummary } from '~~/shared/webring/ring'

const { rings } = defineProps<{ rings: readonly RingSummary[] }>()
</script>

<template>
  <ul class="divide-default divide-y border-(length:--edge) border-(--ink)">
    <li v-for="ring in rings" :key="ring.uri">
      <NuxtLink :to="ringPath(ring)" class="level group flex items-start gap-4 p-4">
        <RingTile
          :seed="ring.uri"
          :name="ring.name"
          :did="ring.did"
          :icon="ring.icon"
          :emblem="ring.emblem"
          class="level-tile"
        />
        <div class="min-w-0 flex-1">
          <p class="font-pixel group-hover:text-accent truncate text-lg leading-6 font-semibold" dir="auto">
            {{ ring.name }}
          </p>
          <p v-if="ring.description" class="text-muted line-clamp-2 text-sm" dir="auto">{{ ring.description }}</p>
          <p class="text-muted mt-1 text-xs">
            {{ $t('ring.byline', { handle: isolate(ring.handle ?? ring.did) }) }}
          </p>
        </div>
        <span class="font-pixel text-muted shrink-0 text-sm leading-6 tabular-nums">
          {{ $t('ring.sites', ring.memberCount) }}
        </span>
        <span class="level-cursor font-arcade text-accent shrink-0 text-xs leading-6" aria-hidden="true">◀</span>
      </NuxtLink>
    </li>
  </ul>
</template>

<style scoped>
.level-cursor {
  visibility: hidden;
}

.level:focus-visible .level-cursor {
  visibility: visible;
}

@media (hover: hover) {
  .level:hover {
    background-color: color-mix(in srgb, var(--accent) 7%, transparent);
  }

  .level:hover .level-cursor {
    visibility: visible;
    animation: retro-blink 0.8s steps(1) infinite;
  }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .level:hover .level-tile {
    animation: hop 360ms steps(3);
  }
}

@keyframes hop {
  50% {
    transform: translateY(-0.25rem);
  }
}
</style>
