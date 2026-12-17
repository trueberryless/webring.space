<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
useHead(() => ({ title: `${t('explore.title')} · webring.space` }))

const query = ref('')
const { data, status, error, refresh } = await useAsyncData('rings', () => fetchRings(), {
  default: () => ({ rings: [] }),
  lazy: true,
  server: false,
})

const rings = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return data.value.rings
  return data.value.rings.filter((ring) =>
    [ring.name, ring.description, ring.handle].some((field) => field?.toLowerCase().includes(q)),
  )
})
const loading = computed(() => (status.value === 'pending' || status.value === 'idle') && !data.value.rings.length)
</script>

<template>
  <div class="w-full space-y-10">
    <section class="space-y-4">
      <h1 class="text-3xl font-bold tracking-tight text-balance">{{ $t('explore.headline') }}</h1>
      <p class="text-muted text-pretty">{{ $t('explore.intro') }}</p>
      <UButton to="/new" icon="i-lucide-plus" :label="$t('explore.create')" />
    </section>

    <section class="space-y-4" aria-labelledby="rings-heading">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="rings-heading" class="text-lg font-semibold">{{ $t('explore.allRings') }}</h2>
        <UInput
          v-model="query"
          type="search"
          icon="i-lucide-search"
          class="w-full sm:w-72"
          :placeholder="$t('explore.search')"
          :aria-label="$t('explore.search')"
        />
      </div>

      <RingListSkeleton v-if="loading" :rows="2" />
      <UAlert
        v-else-if="error"
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="$t('explore.error')"
        :actions="[{ label: $t('common.retry'), color: 'neutral', variant: 'subtle', onClick: () => void refresh() }]"
      />
      <RingList v-else-if="rings.length" :rings="rings" />
      <p v-else class="empty-state">
        {{ query ? $t('explore.noMatches') : $t('explore.empty') }}
      </p>
    </section>
  </div>
</template>
