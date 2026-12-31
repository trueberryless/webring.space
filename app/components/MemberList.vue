<script setup lang="ts">
import type { LinkStatus } from '~~/shared/webring/links'
import type { Member } from '~~/shared/webring/ring'

const { linksOf = () => undefined, members } = defineProps<{
  linksOf?: (member: Member) => LinkStatus | undefined
  members: readonly Member[]
}>()

function skippedStatus(member: Member): LinkStatus | undefined {
  const status = linksOf(member)
  return status === 'found' ? undefined : status
}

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
  <ol class="divide-default divide-y border-(length:--edge) border-(--ink)">
    <li v-for="(member, index) in members" :key="member.uri" class="flex items-start gap-3 p-4">
      <span class="font-arcade text-muted w-6 shrink-0 text-end text-[0.625rem] leading-6" aria-hidden="true">
        {{ formatScore(index + 1, 2) }}
      </span>
      <div class="min-w-0 flex-1">
        <a
          :href="member.url"
          target="_blank"
          rel="noopener"
          class="font-pixel hover:text-accent inline-flex max-w-full items-center gap-1 text-lg leading-6 font-semibold"
        >
          <span class="truncate" dir="auto">{{ member.title }}</span>
          <UIcon name="i-pixelarticons-external-link" class="text-muted size-4 shrink-0" aria-hidden="true" />
          <span class="sr-only">{{ $t('a11y.newTab') }}</span>
        </a>
        <p v-if="member.description" class="text-muted line-clamp-2 text-sm" dir="auto">{{ member.description }}</p>
        <p class="text-muted mt-1 truncate text-xs">
          <bdi>{{ host(member.url) }}</bdi> ·
          <NuxtLink :to="`/u/${member.handle ?? member.did}`" class="hover:text-accent"
            ><bdi>@{{ member.handle ?? member.did }}</bdi></NuxtLink
          >
        </p>
        <LinkBadge v-if="skippedStatus(member)" :status="skippedStatus(member)!" class="mt-2" />
      </div>
      <div v-if="$slots.actions" class="-my-[5px] flex shrink-0 items-center gap-1.5">
        <slot name="actions" :member="member" />
      </div>
    </li>
  </ol>
</template>
