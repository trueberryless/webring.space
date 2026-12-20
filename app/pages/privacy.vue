<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const user = useAuthUser()
const { t } = useI18n()
useHead(() => ({ title: `${t('privacy.title')} · webring.space` }))

const recordsUrl = computed(() => (user.value ? `https://pdsls.dev/at/${user.value.did}` : 'https://pdsls.dev'))
</script>

<template>
  <div class="max-w-2xl py-8">
    <h1 class="mb-2 text-3xl font-bold tracking-tight">{{ $t('privacy.title') }}</h1>
    <p class="text-muted mb-12 text-sm">{{ $t('privacy.updated') }}</p>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight">
      {{ $t('privacy.s1Title') }}
    </h2>
    <i18n-t keypath="privacy.s1Body" tag="p" class="text-toned mb-4 leading-relaxed">
      <template #link>
        <a
          :href="recordsUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="text-(--accent) underline underline-offset-4 hover:opacity-80"
          >pdsls.dev<span class="sr-only">{{ $t('a11y.newTab') }}</span></a
        >
      </template>
    </i18n-t>
    <p class="text-toned mb-6 leading-relaxed">{{ $t('privacy.s1Icons') }}</p>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight">
      {{ $t('privacy.s2Title') }}
    </h2>
    <p class="text-toned mb-6 leading-relaxed">{{ $t('privacy.s2Body') }}</p>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight">
      {{ $t('privacy.s3Title') }}
    </h2>
    <p class="text-toned mb-4 leading-relaxed">{{ $t('privacy.s3Body') }}</p>
    <p class="text-toned mb-6 leading-relaxed">{{ $t('privacy.s3Github') }}</p>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight">
      {{ $t('privacy.s4Title') }}
    </h2>
    <p class="text-toned mb-6 leading-relaxed">{{ $t('privacy.s4Body') }}</p>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight">
      {{ $t('privacy.s5Title') }}
    </h2>
    <p class="text-toned mb-6 leading-relaxed">{{ $t('privacy.s5Body') }}</p>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight">
      {{ $t('privacy.s6Title') }}
    </h2>
    <p class="text-toned mb-6 leading-relaxed">{{ $t('privacy.s6Body') }}</p>
  </div>
</template>
