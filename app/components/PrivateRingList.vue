<script setup lang="ts">
import type { RingView } from '~~/shared/webring/ring'
import { privatePath } from '~~/shared/webring/private'

const access = usePrivateAccess()
const { listPrivateRings } = usePrivateRings()
const rings = ref<RingView[] | null>(null)
const failed = ref(false)

async function load() {
  if (access.value !== 'granted') return
  try {
    rings.value = await listPrivateRings()
  } catch {
    failed.value = true
  }
}

watch(access, () => void load(), { immediate: true })

function pathOf(ring: RingView) {
  return privatePath({ authority: ring.did, skey: ring.rkey })
}
</script>

<template>
  <section class="space-y-4" aria-labelledby="private-heading">
    <h2 id="private-heading" class="text-lg font-semibold">{{ $t('private.listTitle') }}</h2>
    <UAlert
      v-if="access === 'missing'"
      color="neutral"
      variant="subtle"
      icon="i-pixelarticons-lock"
      :description="$t('ringForm.privateAccess')"
      :actions="[
        {
          label: $t('ringForm.allowPrivate'),
          color: 'neutral',
          variant: 'subtle',
          onClick: () => void requestPrivateAccess(),
        },
      ]"
    />
    <p v-else-if="failed" class="text-muted text-sm">{{ $t('profile.error') }}</p>
    <RingListSkeleton v-else-if="!rings" :rows="1" />
    <ul v-else-if="rings.length" class="divide-default divide-y border-(length:--edge) border-(--ink)">
      <li v-for="ring in rings" :key="ring.uri">
        <NuxtLink :to="pathOf(ring)" class="group flex items-start gap-3 p-4">
          <RingTile :seed="ring.uri" :name="ring.name" :emblem="ring.emblem" />
          <div class="min-w-0 flex-1">
            <p class="group-hover:text-accent flex items-center gap-1.5 truncate font-medium">
              <UIcon name="i-pixelarticons-lock" class="text-muted size-4 shrink-0" aria-hidden="true" />
              <span class="truncate" dir="auto">{{ ring.name }}</span>
            </p>
            <p v-if="ring.description" class="text-muted line-clamp-2 text-sm" dir="auto">{{ ring.description }}</p>
          </div>
          <span class="text-muted shrink-0 text-sm leading-6 tabular-nums">{{
            $t('ring.sites', ring.members.length)
          }}</span>
        </NuxtLink>
      </li>
    </ul>
    <p v-else class="empty-state">
      {{ $t('private.empty') }}
    </p>
  </section>
</template>
