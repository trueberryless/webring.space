<script setup lang="ts">
import type { RingSummary } from '~~/shared/webring/ring'

const { rings } = defineProps<{ rings: readonly RingSummary[] }>()
</script>

<template>
  <ul class="border-default divide-default divide-y rounded-lg border">
    <li v-for="ring in rings" :key="ring.uri">
      <NuxtLink :to="ringPath(ring)" class="group flex items-start gap-3 p-4">
        <UIcon name="i-lucide-circle-dot" class="text-muted mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="group-hover:text-accent truncate font-medium">{{ ring.name }}</p>
          <p v-if="ring.description" class="text-muted line-clamp-2 text-sm">{{ ring.description }}</p>
          <p class="text-muted mt-1 text-xs">
            {{ $t('ring.byline', { handle: ring.handle ?? ring.did }) }}
          </p>
        </div>
        <span class="text-muted shrink-0 text-sm leading-6 tabular-nums">{{ $t('ring.sites', ring.memberCount) }}</span>
      </NuxtLink>
    </li>
  </ul>
</template>
