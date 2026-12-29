<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
useHead(() => ({ title: `${t('explore.title')} · webring.space` }))

if (import.meta.server) {
  useHead({ link: [{ rel: 'preload', href: '/api/rings', as: 'fetch', crossorigin: 'anonymous' }] })
}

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
const siteCount = computed(() => data.value.rings.reduce((sum, ring) => sum + ring.memberCount, 0))
const counted = computed(() => !loading.value && !error.value)
const hud = computed(() => [
  { label: t('explore.hudRings'), count: data.value.rings.length },
  { label: t('explore.hudSites'), count: siteCount.value },
])
</script>

<template>
  <div class="w-full space-y-12">
    <section class="grid items-center gap-8 sm:grid-cols-[1fr_auto]">
      <div class="space-y-5">
        <div class="parade flex items-end gap-4 sm:hidden" aria-hidden="true">
          <PixelArt sprite="controller" body="var(--pink)" :scale="3" />
          <PixelArt sprite="coin" :scale="3" />
          <PixelArt sprite="heart" :scale="3" />
          <PixelArt sprite="controller" body="var(--cyan)" :scale="3" />
          <PixelArt sprite="star" :scale="3" />
        </div>
        <p class="kicker text-muted">
          <span class="blink text-accent" aria-hidden="true">▶</span>
          {{ $t('explore.kicker') }}
        </p>
        <h1 class="text-4xl leading-[1.05] text-balance sm:text-5xl">{{ $t('explore.headline') }}</h1>
        <p class="text-muted max-w-xl text-pretty">{{ $t('explore.intro') }}</p>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-4">
          <UButton to="/new" size="lg" icon="i-pixelarticons-plus" :label="$t('explore.create')" />
          <dl class="flex gap-5">
            <div v-for="item in hud" :key="item.label" class="flex flex-col-reverse">
              <dt class="kicker text-muted">{{ item.label }}</dt>
              <dd class="font-arcade text-base leading-6 tabular-nums">
                <template v-if="counted">
                  <span aria-hidden="true">{{ formatScore(item.count) }}</span>
                  <span class="sr-only">{{ item.count }}</span>
                </template>
                <span v-else aria-hidden="true">---</span>
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <div class="hidden justify-center sm:flex"><HeroOrbit /></div>
    </section>

    <section class="grid items-start gap-8 sm:grid-cols-2">
      <div class="space-y-4">
        <h2 class="text-xl">{{ $t('explore.tryTitle') }}</h2>
        <RingDemo />
      </div>
      <div class="space-y-4">
        <h2 class="text-xl">{{ $t('explore.joinTitle') }}</h2>
        <ol class="space-y-4">
          <li v-for="step in 3" :key="step" class="flex items-start gap-3">
            <span class="font-arcade text-accent shrink-0 text-xs leading-6" aria-hidden="true">{{ step }}</span>
            <span class="text-pretty">{{ $t(`explore.step${step}`) }}</span>
          </li>
        </ol>
      </div>
    </section>

    <section class="space-y-4" aria-labelledby="rings-heading">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="rings-heading" class="text-xl">{{ $t('explore.allRings') }}</h2>
        <UInput
          v-model="query"
          type="search"
          icon="i-pixelarticons-search"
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
        icon="i-pixelarticons-warning-box"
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

<style scoped>
.parade > :nth-child(odd) {
  animation: bob 0.9s steps(2) infinite alternate;
}

.parade > :nth-child(even) {
  animation: bob 0.9s steps(2) -0.45s infinite alternate;
}

@keyframes bob {
  to {
    transform: translateY(-0.375rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .parade > * {
    animation: none;
  }
}
</style>
