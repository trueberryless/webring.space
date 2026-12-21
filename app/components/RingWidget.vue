<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { privatePath } from '~~/shared/webring/private'

const { ring, siteUrl } = defineProps<{
  ring: { did: string; handle?: string; joinPolicy?: string; name: string; rkey: string }
  siteUrl: string
}>()

const { t } = useI18n()
const { current, dir } = useLocale()
const arrows = computed(() => (dir.value === 'rtl' ? { prev: '→', next: '←' } : { prev: '←', next: '→' }))
const origin = useRequestURL().origin
const { copy, copied } = useClipboard({ legacy: true })

const links = computed(() => {
  const isPrivate = ring.joinPolicy === 'invite'
  const base = `${origin}/go/${isPrivate ? 'private/' : ''}${ring.did}/${ring.rkey}`
  const from = `?from=${encodeURIComponent(siteUrl)}`
  const home = isPrivate ? privatePath({ authority: ring.did, skey: ring.rkey }) : ringPath(ring)
  return {
    prev: `${base}/prev${from}`,
    random: `${base}/random${from}`,
    next: `${base}/next${from}`,
    home: `${origin}${home}`,
  }
})

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const snippet = computed(() =>
  [
    `<nav lang="${current.value}"${dir.value === 'rtl' ? ' dir="rtl"' : ''} aria-label="${escape(t('widget.label', { name: ring.name }))}">`,
    `  <a href="${links.value.prev}">${arrows.value.prev} ${escape(t('widget.prev'))}</a>`,
    `  <a href="${links.value.home}">${escape(ring.name)}</a>`,
    `  <a href="${links.value.random}">${escape(t('widget.random'))}</a>`,
    `  <a href="${links.value.next}">${escape(t('widget.next'))} ${arrows.value.next}</a>`,
    `</nav>`,
  ].join('\n'),
)
</script>

<template>
  <div class="space-y-3">
    <p class="text-muted text-sm">{{ $t('widget.intro') }}</p>
    <div
      class="border-default flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-lg border p-4 text-sm"
    >
      <span class="text-accent">{{ arrows.prev }} {{ $t('widget.prev') }}</span>
      <span class="font-pixel font-semibold" dir="auto">{{ ring.name }}</span>
      <span class="text-accent">{{ $t('widget.random') }}</span>
      <span class="text-accent">{{ $t('widget.next') }} {{ arrows.next }}</span>
    </div>
    <div class="relative">
      <pre
        class="border-default bg-muted overflow-x-auto rounded-lg border p-4 pe-16 text-xs leading-5"
      ><code>{{ snippet }}</code></pre>
      <UButton
        class="absolute end-3 top-[11px]"
        color="neutral"
        variant="ghost"
        size="sm"
        :icon="copied ? 'i-pixelarticons-check' : 'i-pixelarticons-copy'"
        :aria-label="copied ? $t('widget.copied') : $t('widget.copy')"
        @click="copy(snippet)"
      />
    </div>
    <i18n-t keypath="widget.hint" tag="p" class="text-muted text-xs">
      <template #link>
        <NuxtLink to="/developers" class="text-(--accent) underline underline-offset-4 hover:opacity-80">{{
          $t('widget.docs')
        }}</NuxtLink>
      </template>
    </i18n-t>
  </div>
</template>
