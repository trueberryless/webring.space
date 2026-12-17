<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { REPO_URL } from '~~/shared/translations'

const { t } = useI18n()
useHead(() => ({ title: `${t('developers.title')} | webring.space` }))

const links = computed(() => [
  { path: '/go/{owner}/{ring}/next', description: t('developers.next') },
  { path: '/go/{owner}/{ring}/prev', description: t('developers.prev') },
  { path: '/go/{owner}/{ring}/random', description: t('developers.random') },
])

const endpoints = computed(() => [
  { path: '/api/rings', description: t('developers.rings') },
  { path: '/api/rings/{owner}/{ring}', description: t('developers.ring') },
  { path: '/api/actors/{actor}', description: t('developers.actor') },
])

const lexiconsUrl = `${REPO_URL}/blob/main/shared/atproto/lexicons.ts`
</script>

<template>
  <div class="max-w-2xl py-8">
    <h1 class="mb-2 text-3xl font-bold tracking-tight text-neutral-900 dark:text-white">
      {{ $t('developers.title') }}
    </h1>
    <p class="text-muted mb-12 text-sm">{{ $t('developers.intro') }}</p>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight text-neutral-900 dark:text-white">
      {{ $t('developers.linksTitle') }}
    </h2>
    <i18n-t keypath="developers.linksBody" tag="p" class="mb-6 leading-relaxed text-neutral-700 dark:text-neutral-300">
      <template #owner><code class="code">{owner}</code></template>
      <template #ring><code class="code">{ring}</code></template>
    </i18n-t>
    <dl class="border-default divide-default mb-6 divide-y rounded-lg border">
      <div v-for="link in links" :key="link.path" class="space-y-1 p-4">
        <dt>
          <code class="text-sm break-all">GET {{ link.path }}</code>
        </dt>
        <dd class="text-muted text-sm">{{ link.description }}</dd>
      </div>
    </dl>
    <i18n-t keypath="developers.fromBody" tag="p" class="mb-4 leading-relaxed text-neutral-700 dark:text-neutral-300">
      <template #from><code class="code">?from=</code></template>
      <template #referer><code class="code">Referer</code></template>
    </i18n-t>
    <i18n-t
      keypath="developers.privateBody"
      tag="p"
      class="mb-6 leading-relaxed text-neutral-700 dark:text-neutral-300"
    >
      <template #path><code class="code">/go/private/</code></template>
    </i18n-t>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight text-neutral-900 dark:text-white">
      {{ $t('developers.apiTitle') }}
    </h2>
    <p class="mb-6 leading-relaxed text-neutral-700 dark:text-neutral-300">{{ $t('developers.apiBody') }}</p>
    <dl class="border-default divide-default mb-6 divide-y rounded-lg border">
      <div v-for="endpoint in endpoints" :key="endpoint.path" class="space-y-1 p-4">
        <dt>
          <code class="text-sm break-all">GET {{ endpoint.path }}</code>
        </dt>
        <dd class="text-muted text-sm">{{ endpoint.description }}</dd>
      </div>
    </dl>

    <h2 class="mt-10 mb-4 text-xl font-semibold tracking-tight text-neutral-900 dark:text-white">
      {{ $t('developers.recordsTitle') }}
    </h2>
    <i18n-t
      keypath="developers.recordsBody"
      tag="p"
      class="mb-6 leading-relaxed text-neutral-700 dark:text-neutral-300"
    >
      <template #nsid><code class="code">space.webring.*</code></template>
      <template #link>
        <a
          :href="lexiconsUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="text-(--accent) underline underline-offset-4 hover:opacity-80"
          >{{ $t('developers.lexicons') }}</a
        >
      </template>
    </i18n-t>
  </div>
</template>

<style scoped>
.code {
  border: 1px solid var(--ui-border);
  border-radius: var(--radius-sm);
  background-color: var(--ui-bg-muted);
  padding: 0.125rem 0.375rem;
  font-size: 0.875em;
}
</style>
