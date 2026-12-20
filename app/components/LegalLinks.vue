<script setup lang="ts">
import { REPO_URL } from '~~/shared/translations'

const { footer = false } = defineProps<{ footer?: boolean }>()
const secondary = computed(() => (footer ? 'max-lg:hidden' : ''))
const rowGap = computed(() => (footer ? 'gap-y-1' : 'gap-y-3'))
</script>

<template>
  <nav
    class="text-muted flex flex-wrap items-center justify-center gap-x-4 text-sm"
    :class="rowGap"
    :aria-label="$t('footer.legal')"
  >
    <NuxtLink to="/terms" class="hover:text-accent">{{ $t('footer.terms') }}</NuxtLink>
    <NuxtLink to="/privacy" class="hover:text-accent">{{ $t('footer.privacy') }}</NuxtLink>
    <NuxtLink to="/translations" class="hover:text-accent">{{ $t('footer.translations') }}</NuxtLink>
    <NuxtLink to="/developers" class="hover:text-accent">{{ $t('footer.developers') }}</NuxtLink>
    <a :href="REPO_URL" target="_blank" rel="noopener noreferrer" class="hover:text-accent">
      {{ $t('footer.source') }}
      <span class="sr-only">{{ $t('a11y.newTab') }}</span>
    </a>
    <a
      :href="`${REPO_URL}/issues/new/choose`"
      target="_blank"
      rel="noopener noreferrer"
      class="hover:text-accent"
      :class="secondary"
    >
      {{ $t('footer.issue') }}
      <span class="sr-only">{{ $t('a11y.newTab') }}</span>
    </a>
    <a
      href="https://atproto.com"
      target="_blank"
      rel="noopener noreferrer"
      class="hover:text-accent"
      :class="secondary"
    >
      {{ $t('footer.builtOn') }}
      <span class="sr-only">{{ $t('a11y.newTab') }}</span>
    </a>
    <a href="https://www.netlify.com" target="_blank" rel="noopener noreferrer" class="hover:text-accent">
      {{ $t('footer.hostedOn') }}
      <span class="sr-only">{{ $t('a11y.newTab') }}</span>
    </a>
  </nav>
</template>
