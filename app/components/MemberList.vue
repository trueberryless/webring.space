<script setup lang="ts">
import type { Member } from '~~/shared/webring/ring'

const { members } = defineProps<{ members: readonly Member[] }>()

function host(url: string): string {
  try {
    const u = new URL(url)
    return `${u.host}${u.pathname === '/' ? '' : u.pathname}`
  } catch {
    return url
  }
}
</script>

<template>
  <ol class="border-default divide-default divide-y rounded-lg border">
    <li v-for="(member, index) in members" :key="member.uri" class="flex items-start gap-3 p-4">
      <span class="text-muted mt-0.5 w-6 shrink-0 text-end text-sm tabular-nums" aria-hidden="true">
        {{ index + 1 }}
      </span>
      <div class="min-w-0 flex-1">
        <a
          :href="member.url"
          target="_blank"
          rel="noopener"
          class="hover:text-accent inline-flex max-w-full items-center gap-1 font-medium"
        >
          <span class="truncate">{{ member.title }}</span>
          <UIcon name="i-lucide-arrow-up-right" class="text-muted size-4 shrink-0" aria-hidden="true" />
          <span class="sr-only">{{ $t('a11y.newTab') }}</span>
        </a>
        <p v-if="member.description" class="text-muted line-clamp-2 text-sm">{{ member.description }}</p>
        <p class="text-muted mt-1 truncate text-xs">
          {{ host(member.url) }} ·
          <NuxtLink :to="`/u/${member.handle ?? member.did}`" class="hover:text-accent"
            >@{{ member.handle ?? member.did }}</NuxtLink
          >
        </p>
      </div>
      <div v-if="$slots.actions" class="-my-0.5 flex shrink-0 items-center gap-1">
        <slot name="actions" :member="member" />
      </div>
    </li>
  </ol>
</template>
