<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { error } = defineProps<{ error: { statusCode?: number } }>()
const notFound = computed(() => error.statusCode === 404)

const { t } = useI18n()
const { current, dir } = useLocale()
const uiLocale = computed(() => uiLocaleFor(current.value))
useHead(() => ({ title: `${notFound.value ? t('notFound.title') : t('notFound.errorTitle')} · webring.space` }))
</script>

<template>
  <UApp :locale="uiLocale" :dir="dir">
    <NuxtLayout>
      <div class="space-y-5 py-10 text-center">
        <p class="game-over font-arcade text-2xl leading-10 sm:text-3xl" aria-hidden="true">
          {{ $t('notFound.gameOver') }}
        </p>
        <p class="kicker text-muted justify-center tabular-nums">{{ error.statusCode }}</p>
        <h1 class="text-2xl font-bold tracking-tight">
          {{ notFound ? $t('notFound.title') : $t('notFound.errorTitle') }}
        </h1>
        <p class="text-muted text-sm">{{ notFound ? $t('notFound.body') : $t('notFound.errorBody') }}</p>
        <UButton
          :label="$t('notFound.home')"
          icon="i-pixelarticons-reload"
          color="neutral"
          variant="subtle"
          @click="clearError({ redirect: '/' })"
        />
      </div>
    </NuxtLayout>
  </UApp>
</template>

<style scoped>
.game-over {
  color: var(--pink);
  text-shadow:
    3px 3px 0 var(--ink),
    6px 6px 0 var(--yellow);
}
</style>
