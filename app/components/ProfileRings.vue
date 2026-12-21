<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { actor, self = false } = defineProps<{ actor: string; self?: boolean }>()

const { data, status, error, refresh } = await useAsyncData(
  () => `actor:${actor}`,
  () => fetchActor(actor, self),
  { lazy: true, server: !self },
)
const loading = computed(() => !data.value && (status.value === 'pending' || status.value === 'idle'))
const joined = computed(() => data.value?.joined.filter((entry) => !entry.gone) ?? [])

const { t } = useI18n()
const toast = useToast()
const { cleanUpSites } = useWebrings()

watch(
  () => data.value?.joined,
  async (entries) => {
    if (!self || !entries?.some((entry) => entry.gone)) return
    try {
      const removed = await cleanUpSites(entries)
      toast.add({ title: t('profile.cleanedUp', removed.length), icon: 'i-pixelarticons-eraser', color: 'neutral' })
    } catch (err) {
      console.error('[webring] could not remove sites of deleted rings', err)
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-10">
    <section class="space-y-4" aria-labelledby="owned-heading">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="owned-heading" class="text-lg font-semibold">{{ $t('profile.owned') }}</h2>
        <UButton v-if="self" to="/new" icon="i-pixelarticons-plus" size="sm" :label="$t('explore.create')" />
      </div>
      <RingListSkeleton v-if="loading" :rows="2" />
      <UAlert
        v-else-if="error"
        color="error"
        variant="subtle"
        icon="i-pixelarticons-warning-box"
        :title="$t('profile.error')"
        :actions="[{ label: $t('common.retry'), color: 'neutral', variant: 'subtle', onClick: () => void refresh() }]"
      />
      <RingList v-else-if="data?.rings.length" :rings="data.rings" />
      <p v-else class="empty-state">
        {{ self ? $t('profile.ownedEmptySelf') : $t('profile.ownedEmpty') }}
      </p>
    </section>

    <section class="space-y-4" aria-labelledby="joined-heading">
      <h2 id="joined-heading" class="text-lg font-semibold">{{ $t('profile.joined') }}</h2>
      <RingListSkeleton v-if="loading" :rows="2" />
      <ul v-else-if="joined.length" class="divide-default divide-y border-(length:--edge) border-(--ink)">
        <li v-for="entry in joined" :key="entry.site.uri" class="flex items-start gap-3 p-4">
          <UIcon name="i-pixelarticons-globe" class="text-muted mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <NuxtLink
              v-if="entry.ring"
              :to="ringPath(entry.ring)"
              class="hover:text-accent block truncate font-medium"
              dir="auto"
            >
              {{ entry.ring.name }}
            </NuxtLink>
            <p v-else class="text-muted font-medium">{{ $t('profile.ringUnavailable') }}</p>
            <a
              :href="entry.site.url"
              target="_blank"
              rel="noopener"
              class="text-muted hover:text-accent block truncate text-sm"
              dir="auto"
            >
              {{ entry.site.title }}
              <span class="sr-only">{{ $t('a11y.newTab') }}</span>
            </a>
          </div>
        </li>
      </ul>
      <p v-else-if="!error" class="empty-state">
        {{ self ? $t('profile.joinedEmptySelf') : $t('profile.joinedEmpty') }}
      </p>
    </section>
  </div>
</template>
